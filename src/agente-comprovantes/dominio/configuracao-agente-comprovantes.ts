export type ProvedorLlm = 'anthropic' | 'openai' | 'grok' | 'gemini';

export const PROVEDORES_LLM: ProvedorLlm[] = ['anthropic', 'openai', 'grok', 'gemini'];

export interface ConfiguracaoAgenteComprovantes {
  empresaId: string;
  provedorLlm: ProvedorLlm;
  /** Envelope cifrado (CofreCriptografiaService) -- nunca sai em claro fora do usecase que decifra pra chamar o provedor. */
  chaveApiCifrada: string;
  contaCaixaBancoPadraoId: string | null;
  ativo: boolean;
  atualizadoPor: string;
  atualizadoEm: string;
}
