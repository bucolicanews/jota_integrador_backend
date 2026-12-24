export interface ModeloColuna {
  id: string;
  nome: string;
  ordem: number;
  ehFinal: boolean;
}

export interface ModeloQuadroTarefas {
  id: string;
  nome: string;
  criadoEm: string;
}

export interface ModeloQuadroComColunas extends ModeloQuadroTarefas {
  colunas: ModeloColuna[];
}

export interface DadosColunaModelo {
  nome: string;
  ehFinal: boolean;
}

export interface ModelosQuadroTarefasRepositorioPort {
  listar(): Promise<ModeloQuadroComColunas[]>;
  obterPorId(id: string): Promise<ModeloQuadroComColunas | null>;
  criar(nome: string, colunas: DadosColunaModelo[]): Promise<ModeloQuadroComColunas>;
  /** Substitui nome e TODAS as colunas do modelo (editor de admin salva o template inteiro de uma vez, não coluna por coluna). */
  atualizar(id: string, nome: string, colunas: DadosColunaModelo[]): Promise<void>;
  excluir(id: string): Promise<void>;
}

export const MODELOS_QUADRO_TAREFAS_REPOSITORIO = Symbol('MODELOS_QUADRO_TAREFAS_REPOSITORIO');
