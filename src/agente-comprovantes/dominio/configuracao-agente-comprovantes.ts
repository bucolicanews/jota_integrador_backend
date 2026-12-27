export type ProvedorLlm = 'anthropic' | 'openai' | 'grok' | 'gemini';

export const PROVEDORES_LLM: ProvedorLlm[] = ['anthropic', 'openai', 'grok', 'gemini'];

/** Config no nível da empresa -- conta padrão + liga/desliga geral do agente. Provedores de LLM vivem em ConfiguracaoLlmEmpresa (1:N), não aqui. */
export interface ConfiguracaoAgenteEmpresa {
  empresaId: string;
  contaCaixaBancoPadraoId: string | null;
  ativo: boolean;
  atualizadoPor: string;
  atualizadoEm: string;
}

/** Um provedor de LLM configurado por empresa, com posição na cadeia de fallback. */
export interface ConfiguracaoLlmEmpresa {
  id: string;
  empresaId: string;
  provedorLlm: ProvedorLlm;
  /** null = adapter usa o modelo default hardcoded. */
  modelo: string | null;
  /** Envelope cifrado (CofreCriptografiaService) -- nunca sai em claro fora do usecase que decifra pra chamar o provedor. */
  chaveApiCifrada: string;
  ordem: number;
  ativo: boolean;
  atualizadoPor: string;
  atualizadoEm: string;
}
