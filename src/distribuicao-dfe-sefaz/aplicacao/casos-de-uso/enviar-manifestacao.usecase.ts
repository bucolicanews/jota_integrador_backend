import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CofreCertificadosService } from '../../../common/cofre/cofre-certificados.service';
import { AssinadorXmlDsigEnvelopedService, RSA_SHA1 } from '../../../common/assinatura-xml/assinador-xmldsig-enveloped.service';
import { CERTIFICADOS_REPOSITORIO, CertificadosRepositorioPort } from '../../../certificados/aplicacao/portas/certificados-repositorio.port';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { construirXmlEnvEvento } from '../../dominio/construtor-xml-evento';
import { RecepcaoEventoSefazClient } from '../../infraestrutura/soap/recepcao-evento-sefaz.client';

/** 135/136 = sucesso normal. 573 = duplicidade -- SEFAZ já tinha recebido esse mesmo evento, tratado como no-op idempotente (não é erro). */
const CSTAT_SUCESSO_OU_DUPLICADO = new Set([135, 136, 573]);

/**
 * Manda ciência da operação (210210) pra liberar o procNFe futuro de um resNFe -- único
 * tpEvento disparado nesta fase (ver construirXmlEnvEvento). Pode ser chamado mais de uma
 * vez pra mesma chave entre ciclos de polling (resNFe redelivery antes do procNFe chegar)
 * -- isso é esperado e seguro, a SEFAZ responde 573 (tratado acima) em vez de duplicar.
 */
@Injectable()
export class EnviarManifestacaoUseCase {
  private readonly logger = new Logger(EnviarManifestacaoUseCase.name);

  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(CERTIFICADOS_REPOSITORIO) private readonly certificadosRepositorio: CertificadosRepositorioPort,
    private readonly cofreCertificados: CofreCertificadosService,
    private readonly assinador: AssinadorXmlDsigEnvelopedService,
    private readonly recepcaoEventoClient: RecepcaoEventoSefazClient,
    private readonly config: ConfigService,
  ) {}

  async executar(empresaId: string, chaveNFe: string): Promise<void> {
    const empresa = await this.empresasRepositorio.buscarPorId(empresaId);
    if (!empresa) throw new NotFoundException('Empresa não encontrada');

    const refs = await this.certificadosRepositorio.buscarRefsAtivoPorEmpresa(empresaId);
    if (!refs) {
      this.logger.warn(`Empresa ${empresaId} sem certificado ativo -- não é possível manifestar ciência de ${chaveNFe}`);
      return;
    }
    const { arquivo, senha } = await this.cofreCertificados.recuperar(refs.arquivoRef, refs.senhaRef);

    const ambiente = (this.config.get<string>('SEFAZ_DISTRIBUICAO_AMBIENTE') as 'producao' | 'homologacao' | undefined) ?? 'homologacao';
    const tpAmb: '1' | '2' = ambiente === 'producao' ? '1' : '2';

    const { xml, idInfEvento } = construirXmlEnvEvento({ cnpj: empresa.cnpj, chaveNFe, tpAmb, tpEvento: '210210' });
    const xmlAssinado = await this.assinador.assinar(empresaId, idInfEvento, xml, RSA_SHA1);
    const resultado = await this.recepcaoEventoClient.enviar(arquivo, senha, xmlAssinado);

    if (!CSTAT_SUCESSO_OU_DUPLICADO.has(resultado.cStat)) {
      throw new Error(`Manifestação de ciência rejeitada pela SEFAZ pra ${chaveNFe}: cStat ${resultado.cStat} -- ${resultado.xMotivo}`);
    }
    this.logger.log(`Ciência da operação enviada pra ${chaveNFe} (empresa ${empresaId}): cStat ${resultado.cStat}`);
  }
}
