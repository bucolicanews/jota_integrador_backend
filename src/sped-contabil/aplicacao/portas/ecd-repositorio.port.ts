export type IndicadorGrandePorteEcd = 'S' | 'N';
export type TipoEscrituracaoEcd = 'completa' | 'sem_demonstracoes' | 'com_recibo';

export interface ConfiguracaoEcd {
  empresaId: string;
  uf: string | null;
  inscricaoEstadual: string | null;
  nire: string | null;
  naturezaJuridica: string | null;
  indicadorGrandePorte: IndicadorGrandePorteEcd;
  dataAbertura: string | null;
  /** MM-DD -- default '12-31' cobre exercício social = ano-calendário. */
  dataEncerramentoExercicioSocial: string;
  tipoEscrituracao: TipoEscrituracaoEcd;
}

export interface DadosSalvarConfiguracaoEcd {
  empresaId: string;
  uf: string | null;
  inscricaoEstadual: string | null;
  nire: string | null;
  naturezaJuridica: string | null;
  indicadorGrandePorte: IndicadorGrandePorteEcd;
  dataAbertura: string | null;
  dataEncerramentoExercicioSocial: string;
  tipoEscrituracao: TipoEscrituracaoEcd;
  atualizadoPor: string;
}

export interface EcdRepositorioPort {
  buscarConfiguracao(empresaId: string): Promise<ConfiguracaoEcd | null>;
  salvarConfiguracao(dados: DadosSalvarConfiguracaoEcd): Promise<void>;
}

export const ECD_REPOSITORIO = Symbol('ECD_REPOSITORIO');
