import { BadRequestException, ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { CERTIFICADOS_REPOSITORIO, CertificadosRepositorioPort } from '../../../certificados/aplicacao/portas/certificados-repositorio.port';
import { AssinadorXmlDsigEnvelopedService, RSA_SHA256 } from '../../../common/assinatura-xml/assinador-xmldsig-enveloped.service';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { ExigirAssinaturaAtivaUseCase } from '../../../assinaturas/aplicacao/casos-de-uso/exigir-assinatura-ativa.usecase';
import { HISTORICO_CONSULTAS_SERVICO, HistoricoConsultasServicoPort, RegistroHistoricoConsulta } from '../../../serpro/aplicacao/portas/historico-consultas-servico.port';
import { VERIFICAR_ACESSO_SERPRO, VerificarAcessoSerproPort } from '../../../serpro/aplicacao/portas/verificar-acesso-serpro.port';
import { DadosPeriodoDctfweb, montarDadosPeriodoDctfweb, validarPeriodoDctfweb } from '../../dominio/dctfweb';
import { ChamarServicoSerproComCreditoService } from './chamar-servico-serpro-com-credito.service';
import { ConsultarXmlDeclaracaoDctfwebUseCase } from './consultar-xml-declaracao-dctfweb.usecase';

const ID_SISTEMA_DCTFWEB = 'DCTFWEB';
const ID_SERVICO_TRANSMITIR = 'TRANSDECLARACAO310';
const CUSTO_OPERACAO = 'DCTFWEB';

/** Elemento assinado conforme a doc oficial ("o elemento a ser assinado é o ConteudoDeclaracao") -- NÃO CONFIRMADO se o XML devolvido pelo SERPRO já traz esse elemento com atributo `Id="ConteudoDeclaracao"` (convenção usual de assinatura XML do governo, mas nunca visto um XML de exemplo real na doc). Algoritmo (RSA-SHA256) também não confirmado -- mesma situação já documentada pro DPS/NFS-e. NUNCA transmitir contra produção sem validar a assinatura resultante em homologação/trial primeiro. */
const ID_ELEMENTO_ASSINADO = 'ConteudoDeclaracao';

/**
 * TRANSDECLARACAO310 (DCTFWEB) -- ÚNICO entre os 10 sistemas já implementados que exige
 * XML assinado digitalmente dentro do payload (todos os outros são JSON simples,
 * autenticação é só mTLS da chamada SERPRO). Fluxo real, confirmado contra a doc oficial
 * em 2026-12-08 (apicenter.estaleiro.serpro.gov.br/.../solucoes/integra-dctfweb/dctfweb/
 * servicos/entregar_declaracao/): CONSXMLDECLARACAO38 (declaração EM ANDAMENTO) -> assina
 * `ConteudoDeclaracao` -> TRANSDECLARACAO310 com `xmlAssinadoBase64`. "O certificado usado
 * na assinatura deve ser do autor do pedido de dados" -- certificado próprio da empresa
 * (Modo B, cofre), nunca o da Jota, mesmo princípio de `EnviarManifestacaoUseCase`
 * (distribuicao-dfe-sefaz). AÇÃO IRREVERSÍVEL -- declaração fiscal real. NUNCA testado
 * contra o SERPRO (trial ou produção) ainda.
 */
@Injectable()
export class TransmitirDeclaracaoDctfwebUseCase {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(CERTIFICADOS_REPOSITORIO) private readonly certificadosRepositorio: CertificadosRepositorioPort,
    @Inject(VERIFICAR_ACESSO_SERPRO) private readonly verificarAcesso: VerificarAcessoSerproPort,
    @Inject(HISTORICO_CONSULTAS_SERVICO) private readonly historico: HistoricoConsultasServicoPort,
    private readonly exigirAssinaturaAtiva: ExigirAssinaturaAtivaUseCase,
    private readonly chamarServico: ChamarServicoSerproComCreditoService,
    private readonly consultarXmlDeclaracao: ConsultarXmlDeclaracaoDctfwebUseCase,
    private readonly assinador: AssinadorXmlDsigEnvelopedService,
  ) {}

  async executar(empresaId: string, dados: DadosPeriodoDctfweb): Promise<RegistroHistoricoConsulta> {
    try {
      validarPeriodoDctfweb(dados);
    } catch (erro) {
      throw new BadRequestException((erro as Error).message);
    }

    const empresa = await this.empresasRepositorio.buscarPorId(empresaId);
    if (!empresa) throw new ForbiddenException('Empresa não encontrada');

    // Checa o certificado ANTES de gastar qualquer crédito com CONSXMLDECLARACAO38 --
    // sem ele a assinatura nunca vai funcionar mesmo, não faz sentido cobrar a consulta.
    const refs = await this.certificadosRepositorio.buscarRefsAtivoPorEmpresa(empresaId);
    if (!refs) {
      throw new BadRequestException('Empresa sem certificado digital próprio (A1) ativo -- necessário pra assinar a declaração DCTFWEB');
    }

    const acesso = await this.verificarAcesso.possuiAcessoValido(empresaId);
    if (!acesso.valido) throw new ForbiddenException(acesso.motivo ?? 'Empresa sem acesso válido ao SERPRO');

    const planoId = await this.exigirAssinaturaAtiva.executar(empresaId);

    // 1ª chamada SERPRO (bilhável, separada): busca o XML em andamento pra assinar.
    const { xml } = await this.consultarXmlDeclaracao.obterXmlParaAssinar(empresaId, dados);
    const xmlAssinado = await this.assinador.assinar(empresaId, ID_ELEMENTO_ASSINADO, xml, RSA_SHA256);
    const xmlAssinadoBase64 = Buffer.from(xmlAssinado, 'utf8').toString('base64');

    // 2ª chamada SERPRO (bilhável, separada): transmite a declaração assinada.
    const resposta = await this.chamarServico.executar(empresa, planoId, {
      idSistema: ID_SISTEMA_DCTFWEB,
      idServico: ID_SERVICO_TRANSMITIR,
      dados: JSON.stringify({ ...montarDadosPeriodoDctfweb(dados), xmlAssinadoBase64 }),
      custoOperacao: CUSTO_OPERACAO,
      motivo: `Transmitir declaração DCTFWEB -- ${dados.anoPA}/${dados.mesPA ?? '13º'}`,
      funcionalidade: 'Declarar',
    });

    if (!resposta.sucesso) {
      throw new BadRequestException('SERPRO rejeitou a transmissão da declaração DCTFWEB -- confira os valores e tente novamente');
    }

    const numeroRecibo = this.extrairNumeroRecibo(resposta.corpo);
    const resultado: Record<string, unknown> = { anoPA: dados.anoPA, mesPA: dados.mesPA ?? null, categoria: dados.categoria, numeroRecibo };

    return this.historico.salvar(empresaId, ID_SERVICO_TRANSMITIR, resultado);
  }

  private extrairNumeroRecibo(corpo: unknown): string | null {
    try {
      const corpoObj = corpo as { dados?: string };
      if (!corpoObj?.dados) return null;
      const parsed = JSON.parse(corpoObj.dados) as { NumeroRecibo?: string };
      return parsed.NumeroRecibo ?? null;
    } catch {
      return null;
    }
  }
}
