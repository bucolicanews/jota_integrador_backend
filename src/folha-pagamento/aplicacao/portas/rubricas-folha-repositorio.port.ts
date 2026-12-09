export type TipoRubricaFolha = 'provento' | 'desconto';

export interface RubricaFolha {
  id: string;
  empresaId: string;
  nome: string;
  tipo: TipoRubricaFolha;
  incideInss: boolean;
  incideIrrf: boolean;
  incideFgts: boolean;
  incideFerias: boolean;
  incideDecimoTerceiro: boolean;
  contaDespesaId: string | null;
  contaPassivoId: string | null;
  ativo: boolean;
  criadoEm: string;
}

export interface DadosNovaRubricaFolha {
  empresaId: string;
  nome: string;
  tipo: TipoRubricaFolha;
  incideInss: boolean;
  incideIrrf: boolean;
  incideFgts: boolean;
  incideFerias: boolean;
  incideDecimoTerceiro: boolean;
  contaDespesaId: string | null;
  contaPassivoId: string | null;
  criadoPor: string;
}

export interface DadosAtualizarRubricaFolha {
  nome?: string;
  incideInss?: boolean;
  incideIrrf?: boolean;
  incideFgts?: boolean;
  incideFerias?: boolean;
  incideDecimoTerceiro?: boolean;
  contaDespesaId?: string | null;
  contaPassivoId?: string | null;
}

export interface RubricasFolhaRepositorioPort {
  criar(dados: DadosNovaRubricaFolha): Promise<RubricaFolha>;
  buscarPorId(id: string, empresaId: string): Promise<RubricaFolha | null>;
  listarPorEmpresa(empresaId: string, somenteAtivas?: boolean): Promise<RubricaFolha[]>;
  atualizar(id: string, dados: DadosAtualizarRubricaFolha): Promise<void>;
  /** Nunca hard delete -- ver RLS (`rubricas_folha_delete` sempre `false`). */
  marcarAtiva(id: string, ativo: boolean): Promise<void>;
}

export const RUBRICAS_FOLHA_REPOSITORIO = Symbol('RUBRICAS_FOLHA_REPOSITORIO');
