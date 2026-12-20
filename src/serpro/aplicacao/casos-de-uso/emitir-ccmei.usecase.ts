import { BadRequestException, ForbiddenException, Inject, Injectable, InternalServerErrorException } from '@nestjs/common';
import { custoDaOperacao } from '../../../creditos/dominio/credito';
import { DebitarCreditosUseCase } from '../../../creditos/aplicacao/casos-de-uso/debitar-creditos.usecase';
import { EstornarCreditosUseCase } from '../../../creditos/aplicacao/casos-de-uso/estornar-creditos.usecase';
import { ExigirAssinaturaAtivaUseCase } from '../../../assinaturas/aplicacao/casos-de-uso/exigir-assinatura-ativa.usecase';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { CCMEI_REPOSITORIO, CcmeiRepositorioPort } from '../portas/ccmei-repositorio.port';
import { CONSULTAS_SERPRO_REPOSITORIO, ConsultasSerproRepositorioPort } from '../portas/consultas-serpro-repositorio.port';
import { SERPRO_GATEWAY, SerproGatewayPort } from '../portas/serpro-gateway.port';
import { VERIFICAR_ACESSO_SERPRO, VerificarAcessoSerproPort } from '../portas/verificar-acesso-serpro.port';
import { StorageCcmeiService } from '../../infraestrutura/storage-ccmei.service';

const ID_SISTEMA_CCMEI = 'CCMEI';
const ID_SERVICO_EMITIR_CCMEI = 'EMITIRCCMEI121';

/**
 * EMITIRCCMEI121 (CCMEI, funcionalidade Emitir -- confirmado contra a doc oficial em
 * 2026-12-02; diferente de DADOSCCMEI122/`ConsultarCcmeiUseCase`, que é Consultar).
 * NUNCA testado contra o SERPRO -- shape `{cnpj, pdf}` inferido só da doc.
 *
 * Sempre chama o SERPRO de novo (nunca cacheado) -- diferente de `ObterUrlCcmeiUseCase`
 * (que serve o PDF já salvo se existir). Sobrescreve o documento salvo da empresa com o
 * resultado da emissão -- mesmo registro (`ccmei_documentos`, 1 por empresa) usado por
 * DADOSCCMEI122, pensado pra ser sempre o PDF oficial mais recente, veio de qual serviço
 * for.
 */
@Injectable()
export class EmitirCcmeiUseCase {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(VERIFICAR_ACESSO_SERPRO) private readonly verificarAcesso: VerificarAcessoSerproPort,
    @Inject(SERPRO_GATEWAY) private readonly gateway: SerproGatewayPort,
    @Inject(CONSULTAS_SERPRO_REPOSITORIO) private readonly consultasRepositorio: ConsultasSerproRepositorioPort,
    @Inject(CCMEI_REPOSITORIO) private readonly ccmeiRepositorio: CcmeiRepositorioPort,
    private readonly storage: StorageCcmeiService,
    private readonly exigirAssinaturaAtiva: ExigirAssinaturaAtivaUseCase,
    private readonly debitarCreditos: DebitarCreditosUseCase,
    private readonly estornarCreditos: EstornarCreditosUseCase,
  ) {}

  async executar(empresaId: string): Promise<{ url: string; expiraEmSegundos: number }> {
    const empresa = await this.empresasRepositorio.buscarPorId(empresaId);
    if (!empresa) throw new ForbiddenException('Empresa não encontrada');
    if (empresa.regimeTributario !== 'mei') {
      throw new BadRequestException('CCMEI só se aplica a empresas MEI');
    }

    const acesso = await this.verificarAcesso.possuiAcessoValido(empresaId);
    if (!acesso.valido) throw new ForbiddenException(acesso.motivo ?? 'Empresa sem acesso válido ao SERPRO');

    await this.exigirAssinaturaAtiva.executar(empresaId);

    await this.debitarCreditos.executar(empresa.contadorId, empresaId, ID_SISTEMA_CCMEI, `Emitir CCMEI -- empresa ${empresaId}`);

    let sucesso = false;
    let codigoErro: string | null = null;
    let corpo: unknown;

    try {
      const resposta = await this.gateway.consultar({
        idSistema: ID_SISTEMA_CCMEI,
        idServico: ID_SERVICO_EMITIR_CCMEI,
        contribuinteCnpj: empresa.cnpj,
        empresaId: empresa.id,
        modoAcessoSerpro: empresa.modoAcessoSerpro,
        // Doc oficial diz dados="" (vazio) -- INNOVAMSG63 tinha a mesma instrução e deu
        // HTTP 400 real com string vazia (confirmado contra produção em 2026-12-02);
        // '{}' resolveu lá. Aplicado aqui por analogia, mas NUNCA testado neste serviço
        // especificamente (é Emitir -- ação real, não testada sem autorização extra).
        dados: '{}',
        funcionalidade: 'Emitir',
      });
      sucesso = resposta.sucesso;
      corpo = resposta.corpo;
      if (!sucesso) codigoErro = `HTTP_${resposta.statusHttp}`;
    } catch {
      codigoErro = 'ERRO_COMUNICACAO';
    }

    if (!sucesso) {
      await this.estornarCreditos.executar(empresa.contadorId, empresaId, custoDaOperacao(ID_SISTEMA_CCMEI), `Emitir CCMEI falhou (${codigoErro})`);
    }

    await this.consultasRepositorio.registrar({
      contadorId: empresa.contadorId,
      empresaId,
      idSistema: ID_SISTEMA_CCMEI,
      idServico: ID_SERVICO_EMITIR_CCMEI,
      sucesso,
      codigoErro,
      creditosConsumidos: sucesso ? custoDaOperacao(ID_SISTEMA_CCMEI) : 0,
    });

    if (!sucesso) {
      throw new InternalServerErrorException('Não foi possível emitir o CCMEI no momento');
    }

    const pdfBase64 = this.extrairPdfBase64(corpo);
    if (!pdfBase64) {
      throw new InternalServerErrorException('CCMEI emitido, mas o SERPRO não devolveu o PDF nesta resposta');
    }

    const ref = await this.storage.armazenar(empresaId, pdfBase64);
    await this.ccmeiRepositorio.upsert(empresaId, ref);
    return this.storage.gerarUrlAssinada(ref);
  }

  private extrairPdfBase64(corpo: unknown): string | null {
    try {
      const corpoObj = corpo as { dados?: string };
      if (!corpoObj?.dados) return null;
      const parsed = JSON.parse(corpoObj.dados) as { pdf?: string };
      return parsed?.pdf ?? null;
    } catch {
      return null;
    }
  }
}
