export interface FuncionarioRubricaFixa {
  id: string;
  funcionarioId: string;
  rubricaId: string;
  valor: number | null;
  percentual: number | null;
  ativo: boolean;
  criadoEm: string;
}

export interface DadosNovaRubricaFixaFuncionario {
  funcionarioId: string;
  rubricaId: string;
  valor: number | null;
  percentual: number | null;
  criadoPor: string;
}

export interface FuncionarioRubricasFixasRepositorioPort {
  criar(dados: DadosNovaRubricaFixaFuncionario): Promise<FuncionarioRubricaFixa>;
  buscarPorId(id: string, funcionarioId: string): Promise<FuncionarioRubricaFixa | null>;
  listarPorFuncionario(funcionarioId: string, somenteAtivas?: boolean): Promise<FuncionarioRubricaFixa[]>;
  /** Nunca hard delete -- ver RLS (`funcionario_rubricas_fixas_delete` sempre `false`). */
  marcarAtiva(id: string, ativo: boolean): Promise<void>;
}

export const FUNCIONARIO_RUBRICAS_FIXAS_REPOSITORIO = Symbol('FUNCIONARIO_RUBRICAS_FIXAS_REPOSITORIO');
