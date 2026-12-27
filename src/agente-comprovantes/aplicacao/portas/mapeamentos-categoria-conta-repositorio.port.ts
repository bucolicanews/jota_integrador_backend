export interface MapeamentoCategoriaConta {
  id: string;
  empresaId: string;
  categoria: string;
  contaId: string;
  palavrasChave: string[];
  criadoPor: string;
  atualizadoEm: string;
}

export interface DadosSalvarMapeamento {
  empresaId: string;
  categoria: string;
  contaId: string;
  palavrasChave: string[];
  criadoPor: string;
}

export interface ResultadoResolucaoConta {
  /** null quando nem o fallback "despesas_a_classificar" existe ainda pra essa empresa -- tela de revisão obriga escolher uma conta antes de confirmar (nunca inventa uma). */
  contaId: string | null;
  /** false = sem match real (caiu no fallback, ou nem fallback existe) -- quem chama grava isso em `categoria_mapeada` pra tela de revisão avisar e oferecer configurar. */
  mapeadoAutomaticamente: boolean;
}

export interface MapeamentosCategoriaContaRepositorioPort {
  listarPorEmpresa(empresaId: string): Promise<MapeamentoCategoriaConta[]>;
  /** Upsert por (empresa_id, categoria). */
  salvar(dados: DadosSalvarMapeamento): Promise<MapeamentoCategoriaConta>;
  remover(id: string, empresaId: string): Promise<void>;
  /**
   * Resolve a categoria sugerida pela LLM contra os mapeamentos da empresa (match por
   * `categoria` exata ou por `palavras_chave`). Sem match -> cai pra 'despesas_a_classificar'
   * (sempre seedada por empresa), mesmo fallback do NFS-e sem configuração.
   */
  resolverContaPorCategoria(empresaId: string, categoriaSugerida: string): Promise<ResultadoResolucaoConta>;
}

export const MAPEAMENTOS_CATEGORIA_CONTA_REPOSITORIO = Symbol('MAPEAMENTOS_CATEGORIA_CONTA_REPOSITORIO');
