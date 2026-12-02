import { BadRequestException, ForbiddenException, Inject, Injectable, InternalServerErrorException } from '@nestjs/common';
import { ExigirAssinaturaAtivaUseCase } from '../../../assinaturas/aplicacao/casos-de-uso/exigir-assinatura-ativa.usecase';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { HISTORICO_CONSULTAS_SERVICO, HistoricoConsultasServicoPort, RegistroHistoricoConsulta } from '../../../serpro/aplicacao/portas/historico-consultas-servico.port';
import { VERIFICAR_ACESSO_SERPRO, VerificarAcessoSerproPort } from '../../../serpro/aplicacao/portas/verificar-acesso-serpro.port';
import { ChamarServicoSerproComCreditoService } from './chamar-servico-serpro-com-credito.service';

const ID_SISTEMA_PGMEI = 'PGMEI';
const ID_SERVICO_DAS_COD_BARRAS = 'GERARDASCODBARRA22';
const CUSTO_MEI = 'DAS';

interface DasCodigoBarrasMei {
  periodoApuracao: string | null;
  numeroDocumento: string | null;
  dataVencimento: string | null;
  dataLimiteAcolhimento: string | null;
  valorTotal: number | null;
  codigoDeBarras: string[];
}

/**
 * GERARDASCODBARRA22 (PGMEI, funcionalidade Emitir -- mesma pegadinha de GERARDASPDF21/
 * GERARDAS12, confirmada contra a doc oficial em 2026-12-02) -- gera o DAS do MEI só com
 * código de barras, sem PDF. NUNCA testado contra o SERPRO -- shape inferido da doc
 * oficial, confirmar contra o trial antes de produção.
 */
@Injectable()
export class GerarDasCodigoBarrasMeiUseCase {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(VERIFICAR_ACESSO_SERPRO) private readonly verificarAcesso: VerificarAcessoSerproPort,
    @Inject(HISTORICO_CONSULTAS_SERVICO) private readonly historico: HistoricoConsultasServicoPort,
    private readonly exigirAssinaturaAtiva: ExigirAssinaturaAtivaUseCase,
    private readonly chamarServico: ChamarServicoSerproComCreditoService,
  ) {}

  async executar(empresaId: string, periodoApuracao: string, dataConsolidacaoIso?: string): Promise<RegistroHistoricoConsulta> {
    if (!/^\d{6}$/.test(periodoApuracao)) {
      throw new BadRequestException('periodoApuracao deve estar no formato AAAAMM');
    }

    const empresa = await this.empresasRepositorio.buscarPorId(empresaId);
    if (!empresa) throw new ForbiddenException('Empresa não encontrada');
    if (empresa.regimeTributario !== 'mei') {
      throw new BadRequestException('Gerar DAS com código de barras só se aplica a empresas MEI');
    }

    const acesso = await this.verificarAcesso.possuiAcessoValido(empresaId);
    if (!acesso.valido) throw new ForbiddenException(acesso.motivo ?? 'Empresa sem acesso válido ao SERPRO');

    const planoId = await this.exigirAssinaturaAtiva.executar(empresaId);

    const dados: Record<string, string> = { periodoApuracao };
    if (dataConsolidacaoIso) dados.dataConsolidacao = dataConsolidacaoIso.replace(/-/g, '');

    const resposta = await this.chamarServico.executar(empresa, planoId, {
      idSistema: ID_SISTEMA_PGMEI,
      idServico: ID_SERVICO_DAS_COD_BARRAS,
      dados: JSON.stringify(dados),
      custoOperacao: CUSTO_MEI,
      motivo: `Gerar DAS MEI (código de barras) -- período ${periodoApuracao}`,
      funcionalidade: 'Emitir',
    });

    if (!resposta.sucesso) {
      throw new InternalServerErrorException('Não foi possível gerar o DAS no momento');
    }

    const extraido = this.extrair(resposta.corpo);
    if (!extraido) {
      throw new InternalServerErrorException('SERPRO não devolveu os dados do DAS nesta tentativa');
    }
    return this.historico.salvar(empresaId, ID_SERVICO_DAS_COD_BARRAS, { ...extraido });
  }

  private extrair(corpo: unknown): DasCodigoBarrasMei | null {
    try {
      const corpoObj = corpo as { dados?: string };
      if (!corpoObj?.dados) return null;
      const parsed = JSON.parse(corpoObj.dados) as Array<{
        detalhamento?: {
          periodoApuracao?: string;
          numeroDocumento?: string;
          dataVencimento?: string;
          dataLimiteAcolhimento?: string;
          valores?: { total?: number };
          codigoDeBarras?: string[];
        };
      }>;
      const item = Array.isArray(parsed) ? parsed[0] : undefined;
      if (!item?.detalhamento) return null;
      return {
        periodoApuracao: item.detalhamento.periodoApuracao ?? null,
        numeroDocumento: item.detalhamento.numeroDocumento ?? null,
        dataVencimento: item.detalhamento.dataVencimento ?? null,
        dataLimiteAcolhimento: item.detalhamento.dataLimiteAcolhimento ?? null,
        valorTotal: item.detalhamento.valores?.total ?? null,
        codigoDeBarras: item.detalhamento.codigoDeBarras ?? [],
      };
    } catch {
      return null;
    }
  }
}
