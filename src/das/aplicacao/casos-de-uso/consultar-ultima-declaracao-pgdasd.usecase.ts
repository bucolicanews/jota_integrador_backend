import { BadRequestException, ForbiddenException, Inject, Injectable, InternalServerErrorException } from '@nestjs/common';
import { ExigirAssinaturaAtivaUseCase } from '../../../assinaturas/aplicacao/casos-de-uso/exigir-assinatura-ativa.usecase';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { VERIFICAR_ACESSO_SERPRO, VerificarAcessoSerproPort } from '../../../serpro/aplicacao/portas/verificar-acesso-serpro.port';
import { ChamarServicoSerproComCreditoService } from './chamar-servico-serpro-com-credito.service';

const ID_SISTEMA_PGDASD = 'PGDASD';
const ID_SERVICO_ULTIMA_DECLARACAO = 'CONSULTIMADECREC14';
const CUSTO_SIMPLES_NACIONAL = 'PGDAS';

export interface UltimaDeclaracaoPgdasd {
  numeroDeclaracao: string | null;
  reciboPdfBase64: string | null;
  declaracaoPdfBase64: string | null;
  /** Multa por Atraso na Entrega da Declaração (MAED) -- presente só se a declaração original foi entregue fora do prazo. */
  maed: { notificacaoPdfBase64: string | null; darfPdfBase64: string | null } | null;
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
    private readonly exigirAssinaturaAtiva: ExigirAssinaturaAtivaUseCase,
    private readonly chamarServico: ChamarServicoSerproComCreditoService,
  ) {}

  async executar(empresaId: string, periodoApuracao: string): Promise<UltimaDeclaracaoPgdasd> {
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

    return this.extrair(resposta.corpo);
  }

  private extrair(corpo: unknown): UltimaDeclaracaoPgdasd {
    try {
      const corpoObj = corpo as { dados?: string };
      if (!corpoObj?.dados) return { numeroDeclaracao: null, reciboPdfBase64: null, declaracaoPdfBase64: null, maed: null };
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
        maed: parsed.maed ? { notificacaoPdfBase64: parsed.maed.pdfNotificacao ?? null, darfPdfBase64: parsed.maed.pdfDarf ?? null } : null,
      };
    } catch {
      return { numeroDeclaracao: null, reciboPdfBase64: null, declaracaoPdfBase64: null, maed: null };
    }
  }
}
