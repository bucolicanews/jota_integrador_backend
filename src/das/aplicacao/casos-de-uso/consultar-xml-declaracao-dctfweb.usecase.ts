import { BadRequestException, ForbiddenException, Inject, Injectable, InternalServerErrorException } from '@nestjs/common';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { ExigirAssinaturaAtivaUseCase } from '../../../assinaturas/aplicacao/casos-de-uso/exigir-assinatura-ativa.usecase';
import { HISTORICO_CONSULTAS_SERVICO, HistoricoConsultasServicoPort, RegistroHistoricoConsulta } from '../../../serpro/aplicacao/portas/historico-consultas-servico.port';
import { VERIFICAR_ACESSO_SERPRO, VerificarAcessoSerproPort } from '../../../serpro/aplicacao/portas/verificar-acesso-serpro.port';
import { StorageHistoricoConsultasService } from '../../../serpro/infraestrutura/storage-historico-consultas.service';
import { DadosPeriodoDctfweb, montarDadosPeriodoDctfweb, validarPeriodoDctfweb } from '../../dominio/dctfweb';
import { ChamarServicoSerproComCreditoService } from './chamar-servico-serpro-com-credito.service';

const ID_SISTEMA_DCTFWEB = 'DCTFWEB';
const ID_SERVICO_XML_DECLARACAO = 'CONSXMLDECLARACAO38';
const CUSTO_OPERACAO = 'DCTFWEB';

/**
 * CONSXMLDECLARACAO38 (DCTFWEB) -- consulta o XML de uma declaração JÁ transmitida (já
 * assinada), OU gera o XML de uma declaração EM ANDAMENTO (ainda sem assinatura, pronta
 * pra ser assinada e depois enviada em TRANSDECLARACAO310). Confirmado contra a doc
 * oficial em 2026-12-08. `obterXmlParaAssinar` é reaproveitado por
 * `TransmitirDeclaracaoDctfwebUseCase` -- mesma chamada SERPRO (bilhável), nunca duplicada.
 */
@Injectable()
export class ConsultarXmlDeclaracaoDctfwebUseCase {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(VERIFICAR_ACESSO_SERPRO) private readonly verificarAcesso: VerificarAcessoSerproPort,
    @Inject(HISTORICO_CONSULTAS_SERVICO) private readonly historico: HistoricoConsultasServicoPort,
    private readonly storage: StorageHistoricoConsultasService,
    private readonly exigirAssinaturaAtiva: ExigirAssinaturaAtivaUseCase,
    private readonly chamarServico: ChamarServicoSerproComCreditoService,
  ) {}

  /** XML em claro descartado aqui de propósito -- quem precisa dele pra assinar usa `obterXmlParaAssinar`. */
  async executar(empresaId: string, dados: DadosPeriodoDctfweb): Promise<RegistroHistoricoConsulta> {
    const { registro } = await this.consultarInterno(empresaId, dados);
    return { ...registro, resultado: await this.storage.resolverRefs(registro.resultado) };
  }

  /** Usado só por `TransmitirDeclaracaoDctfwebUseCase` -- devolve o XML já decodificado (UTF-8), pronto pra assinar `ConteudoDeclaracao`. */
  async obterXmlParaAssinar(empresaId: string, dados: DadosPeriodoDctfweb): Promise<{ xml: string; registro: RegistroHistoricoConsulta }> {
    const { xmlBase64, registro } = await this.consultarInterno(empresaId, dados);
    if (!xmlBase64) {
      throw new InternalServerErrorException('SERPRO não retornou o XML da declaração DCTFWEB pra assinar');
    }
    return { xml: Buffer.from(xmlBase64, 'base64').toString('utf8'), registro };
  }

  private async consultarInterno(empresaId: string, dados: DadosPeriodoDctfweb): Promise<{ xmlBase64: string | null; registro: RegistroHistoricoConsulta }> {
    try {
      validarPeriodoDctfweb(dados);
    } catch (erro) {
      throw new BadRequestException((erro as Error).message);
    }

    const empresa = await this.empresasRepositorio.buscarPorId(empresaId);
    if (!empresa) throw new ForbiddenException('Empresa não encontrada');

    const acesso = await this.verificarAcesso.possuiAcessoValido(empresaId);
    if (!acesso.valido) throw new ForbiddenException(acesso.motivo ?? 'Empresa sem acesso válido ao SERPRO');

    const planoId = await this.exigirAssinaturaAtiva.executar(empresaId);
    const resposta = await this.chamarServico.executar(empresa, planoId, {
      idSistema: ID_SISTEMA_DCTFWEB,
      idServico: ID_SERVICO_XML_DECLARACAO,
      dados: JSON.stringify(montarDadosPeriodoDctfweb(dados)),
      custoOperacao: CUSTO_OPERACAO,
      motivo: `Consultar XML da declaração DCTFWEB -- ${dados.anoPA}/${dados.mesPA ?? '13º'}`,
    });

    if (!resposta.sucesso) {
      throw new InternalServerErrorException('Não foi possível consultar o XML da declaração DCTFWEB no momento');
    }

    const xmlBase64 = this.extrairXml(resposta.corpo);
    const resultado: Record<string, unknown> = { anoPA: dados.anoPA, mesPA: dados.mesPA ?? null, categoria: dados.categoria };
    if (xmlBase64) resultado.xmlRef = await this.storage.armazenar(empresaId, ID_SERVICO_XML_DECLARACAO, xmlBase64, 'xml');

    const registro = await this.historico.salvar(empresaId, ID_SERVICO_XML_DECLARACAO, resultado);
    return { xmlBase64, registro };
  }

  private extrairXml(corpo: unknown): string | null {
    try {
      const corpoObj = corpo as { dados?: string };
      if (!corpoObj?.dados) return null;
      const parsed = JSON.parse(corpoObj.dados) as { XMLStringBase64?: string };
      return parsed.XMLStringBase64 ?? null;
    } catch {
      return null;
    }
  }
}
