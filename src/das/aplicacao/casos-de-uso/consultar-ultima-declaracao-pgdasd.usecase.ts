import { BadRequestException, ForbiddenException, Inject, Injectable, InternalServerErrorException } from '@nestjs/common';
import { ExigirAssinaturaAtivaUseCase } from '../../../assinaturas/aplicacao/casos-de-uso/exigir-assinatura-ativa.usecase';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { HISTORICO_CONSULTAS_SERVICO, HistoricoConsultasServicoPort, RegistroHistoricoConsulta } from '../../../serpro/aplicacao/portas/historico-consultas-servico.port';
import { VERIFICAR_ACESSO_SERPRO, VerificarAcessoSerproPort } from '../../../serpro/aplicacao/portas/verificar-acesso-serpro.port';
import { StorageHistoricoConsultasService } from '../../../serpro/infraestrutura/storage-historico-consultas.service';
import { ChamarServicoSerproComCreditoService } from './chamar-servico-serpro-com-credito.service';

const ID_SISTEMA_PGDASD = 'PGDASD';
const ID_SERVICO_ULTIMA_DECLARACAO = 'CONSULTIMADECREC14';
const CUSTO_SIMPLES_NACIONAL = 'PGDAS';

interface DadosExtraidosUltimaDeclaracao {
  numeroDeclaracao: string | null;
  reciboPdfBase64: string | null;
  declaracaoPdfBase64: string | null;
  temMaed: boolean;
  maedNotificacaoPdfBase64: string | null;
  maedDarfPdfBase64: string | null;
}

/**
 * CONSULTIMADECREC14 (PGDASD, funcionalidade Consultar -- default) -- NUNCA testado
 * contra o SERPRO até a escrita deste usecase (2026-12-02). Payload confirmado contra a
 * doc oficial (apicenter.estaleiro.serpro.gov.br), shape de resposta inferido do mesmo
 * jeito que CONSDECREC15 (já em produção, `sincronizar-das-empresa.usecase.ts`) --
 * `dados.declaracao`/`dados.recibo` como objetos `{nomeArquivo,pdf}`. Testar contra o
 * trial antes de confiar em produção.
 *
 * Diferença de CONSDECREC15: aquele busca o recibo de uma declaração JÁ CONHECIDA
 * (numeroDeclaracao vindo do sync) -- este busca a última declaração de um período sem
 * saber se existe ou qual é o número, útil como consulta avulsa.
 */
@Injectable()
export class ConsultarUltimaDeclaracaoPgdasdUseCase {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(VERIFICAR_ACESSO_SERPRO) private readonly verificarAcesso: VerificarAcessoSerproPort,
    @Inject(HISTORICO_CONSULTAS_SERVICO) private readonly historico: HistoricoConsultasServicoPort,
    private readonly storage: StorageHistoricoConsultasService,
    private readonly exigirAssinaturaAtiva: ExigirAssinaturaAtivaUseCase,
    private readonly chamarServico: ChamarServicoSerproComCreditoService,
  ) {}

  async executar(empresaId: string, periodoApuracao: string): Promise<RegistroHistoricoConsulta> {
    if (!/^\d{6}$/.test(periodoApuracao)) {
      throw new BadRequestException('periodoApuracao deve estar no formato AAAAMM');
    }

    const empresa = await this.empresasRepositorio.buscarPorId(empresaId);
    if (!empresa) throw new ForbiddenException('Empresa não encontrada');
    if (empresa.regimeTributario !== 'simples_nacional') {
      throw new BadRequestException('Consulta de declaração PGDAS-D só se aplica a empresas do Simples Nacional ME/EPP');
    }

    const acesso = await this.verificarAcesso.possuiAcessoValido(empresaId);
    if (!acesso.valido) throw new ForbiddenException(acesso.motivo ?? 'Empresa sem acesso válido ao SERPRO');

    const planoId = await this.exigirAssinaturaAtiva.executar(empresaId);

    const resposta = await this.chamarServico.executar(empresa, planoId, {
      idSistema: ID_SISTEMA_PGDASD,
      idServico: ID_SERVICO_ULTIMA_DECLARACAO,
      dados: JSON.stringify({ periodoApuracao }),
      custoOperacao: CUSTO_SIMPLES_NACIONAL,
      motivo: `Consultar última declaração PGDAS-D -- período ${periodoApuracao}`,
    });

    if (!resposta.sucesso) {
      throw new InternalServerErrorException('Não foi possível consultar a última declaração no momento');
    }

    const extraido = this.extrair(resposta.corpo);

    const resultado: Record<string, unknown> = { numeroDeclaracao: extraido.numeroDeclaracao, periodoApuracao, temMaed: extraido.temMaed };
    if (extraido.reciboPdfBase64) resultado.reciboRef = await this.storage.armazenar(empresaId, ID_SERVICO_ULTIMA_DECLARACAO, extraido.reciboPdfBase64);
    if (extraido.declaracaoPdfBase64) resultado.declaracaoRef = await this.storage.armazenar(empresaId, ID_SERVICO_ULTIMA_DECLARACAO, extraido.declaracaoPdfBase64);
    if (extraido.maedNotificacaoPdfBase64) resultado.maedNotificacaoRef = await this.storage.armazenar(empresaId, ID_SERVICO_ULTIMA_DECLARACAO, extraido.maedNotificacaoPdfBase64);
    if (extraido.maedDarfPdfBase64) resultado.maedDarfRef = await this.storage.armazenar(empresaId, ID_SERVICO_ULTIMA_DECLARACAO, extraido.maedDarfPdfBase64);

    const registro = await this.historico.salvar(empresaId, ID_SERVICO_ULTIMA_DECLARACAO, resultado);
    return { ...registro, resultado: await this.storage.resolverRefs(registro.resultado) };
  }

  private extrair(corpo: unknown): DadosExtraidosUltimaDeclaracao {
    const vazio: DadosExtraidosUltimaDeclaracao = {
      numeroDeclaracao: null,
      reciboPdfBase64: null,
      declaracaoPdfBase64: null,
      temMaed: false,
      maedNotificacaoPdfBase64: null,
      maedDarfPdfBase64: null,
    };
    try {
      const corpoObj = corpo as { dados?: string };
      if (!corpoObj?.dados) return vazio;
      const parsed = JSON.parse(corpoObj.dados) as {
        numeroDeclaracao?: string;
        recibo?: { pdf?: string };
        declaracao?: { pdf?: string };
        maed?: { pdfNotificacao?: string; pdfDarf?: string };
      };
      return {
        numeroDeclaracao: parsed.numeroDeclaracao ?? null,
        reciboPdfBase64: parsed.recibo?.pdf ?? null,
        declaracaoPdfBase64: parsed.declaracao?.pdf ?? null,
        temMaed: !!parsed.maed,
        maedNotificacaoPdfBase64: parsed.maed?.pdfNotificacao ?? null,
        maedDarfPdfBase64: parsed.maed?.pdfDarf ?? null,
      };
    } catch {
      return vazio;
    }
  }
}
