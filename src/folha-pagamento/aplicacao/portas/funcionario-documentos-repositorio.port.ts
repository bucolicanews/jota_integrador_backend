export type TipoDocumentoFuncionario = 'ctps' | 'rg' | 'cpf' | 'comprovante_residencia' | 'contrato' | 'outro';

export interface DocumentoFuncionario {
  id: string;
  funcionarioId: string;
  tipo: TipoDocumentoFuncionario;
  nomeArquivo: string;
  r2Key: string;
  tamanhoBytes: number | null;
  ativo: boolean;
  criadoEm: string;
}

export interface DadosNovoDocumentoFuncionario {
  funcionarioId: string;
  tipo: TipoDocumentoFuncionario;
  nomeArquivo: string;
  r2Key: string;
  tamanhoBytes: number | null;
  criadoPor: string;
}

export interface FuncionarioDocumentosRepositorioPort {
  criar(dados: DadosNovoDocumentoFuncionario): Promise<DocumentoFuncionario>;
  buscarPorId(id: string, funcionarioId: string): Promise<DocumentoFuncionario | null>;
  listarPorFuncionario(funcionarioId: string): Promise<DocumentoFuncionario[]>;
  /** Nunca hard delete -- ver RLS (`funcionario_documentos_delete` sempre `false`). Objeto no R2 não é expurgado nesta fase. */
  marcarAtivo(id: string, ativo: boolean): Promise<void>;
}

export const FUNCIONARIO_DOCUMENTOS_REPOSITORIO = Symbol('FUNCIONARIO_DOCUMENTOS_REPOSITORIO');
