export type IndicadorAtividadeEfd = '0' | '1' | '2' | '3' | '4' | '9';
export type RegimeApuracaoEfd = 'cumulativo' | 'nao_cumulativo';

export interface ConfiguracaoEfdContribuicoes {
  empresaId: string;
  uf: string | null;
  inscricaoEstadual: string | null;
  indicadorAtividade: IndicadorAtividadeEfd;
  regimeApuracao: RegimeApuracaoEfd;
  contabilistaNome: string | null;
  contabilistaCpf: string | null;
  contabilistaCrc: string | null;
  /** Registro 0000 campo COD_VER -- muda conforme a Tabela de Versão do Leiaute vigente, nunca inferido automaticamente. */
  codVersaoLeiaute: string;
}

export interface DadosSalvarConfiguracaoEfdContribuicoes {
  empresaId: string;
  uf: string | null;
  inscricaoEstadual: string | null;
  indicadorAtividade: IndicadorAtividadeEfd;
  regimeApuracao: RegimeApuracaoEfd;
  contabilistaNome: string | null;
  contabilistaCpf: string | null;
  contabilistaCrc: string | null;
  codVersaoLeiaute: string;
  atualizadoPor: string;
}

export interface EfdContribuicoesRepositorioPort {
  buscarConfiguracao(empresaId: string): Promise<ConfiguracaoEfdContribuicoes | null>;
  salvarConfiguracao(dados: DadosSalvarConfiguracaoEfdContribuicoes): Promise<void>;
}

export const EFD_CONTRIBUICOES_REPOSITORIO = Symbol('EFD_CONTRIBUICOES_REPOSITORIO');
