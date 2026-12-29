export type ProvedorLlmAgenteIa = 'anthropic' | 'openai' | 'grok' | 'gemini';

export interface ConfiguracaoLlmGlobal {
  id: string;
  provedorLlm: ProvedorLlmAgenteIa;
  modelo: string | null;
  chaveApiCifrada: string;
  ordem: number;
  ativo: boolean;
  atualizadoPor: string;
  atualizadoEm: string;
}

export interface DadosNovaConfiguracaoLlmGlobal {
  provedorLlm: ProvedorLlmAgenteIa;
  modelo: string | null;
  chaveApiCifrada: string;
  ordem: number;
  atualizadoPor: string;
}

export interface DadosAtualizacaoConfiguracaoLlmGlobal {
  modelo?: string | null;
  chaveApiCifrada?: string;
  ordem?: number;
  ativo?: boolean;
  atualizadoPor: string;
}

export interface AgenteIaLlmGlobaisRepositorioPort {
  criar(dados: DadosNovaConfiguracaoLlmGlobal): Promise<ConfiguracaoLlmGlobal>;
  listar(): Promise<ConfiguracaoLlmGlobal[]>;
  /** Só ativos, em ordem de tentativa -- é o que a cadeia de execução de fato usa. */
  listarAtivas(): Promise<ConfiguracaoLlmGlobal[]>;
  atualizar(id: string, dados: DadosAtualizacaoConfiguracaoLlmGlobal): Promise<ConfiguracaoLlmGlobal>;
  remover(id: string): Promise<void>;
}

export const AGENTE_IA_LLM_GLOBAIS_REPOSITORIO = Symbol('AGENTE_IA_LLM_GLOBAIS_REPOSITORIO');
