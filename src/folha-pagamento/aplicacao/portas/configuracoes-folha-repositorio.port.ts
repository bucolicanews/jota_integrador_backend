/** Tudo nullable de propósito -- nunca um default que inventa alíquota incerta (ver migration). */
export interface ConfiguracaoFolhaPagamento {
  empresaId: string;
  ratAliquotaPercentual: number | null;
  fapAjuste: number | null;
  terceirosPercentual: number | null;
  anexoSimplesNacional: string | null;
  percentualHoraExtra: number | null;
}

export interface DadosSalvarConfiguracaoFolha {
  empresaId: string;
  ratAliquotaPercentual: number | null;
  fapAjuste: number | null;
  terceirosPercentual: number | null;
  anexoSimplesNacional: string | null;
  percentualHoraExtra: number | null;
  atualizadoPor: string;
}

export interface ConfiguracoesFolhaRepositorioPort {
  buscarPorEmpresa(empresaId: string): Promise<ConfiguracaoFolhaPagamento | null>;
  salvar(dados: DadosSalvarConfiguracaoFolha): Promise<void>;
}

export const CONFIGURACOES_FOLHA_REPOSITORIO = Symbol('CONFIGURACOES_FOLHA_REPOSITORIO');
