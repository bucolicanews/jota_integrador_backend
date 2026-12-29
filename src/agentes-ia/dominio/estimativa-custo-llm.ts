/** Resposta máxima que um agente pode gerar -- mesmo teto usado na reserva de crédito (pior caso) e na chamada real ao provedor. */
export const MAX_TOKENS_RESPOSTA_AGENTE = 4096;

// ~3 caracteres/token é pessimista de propósito (real da Anthropic gira em ~4 pra
// português) -- reserva de crédito nunca pode subestimar o gasto real. Trocar por um
// tokenizer de verdade (ex: @anthropic-ai/tokenizer) se a imprecisão virar problema.
const CARACTERES_POR_TOKEN_ESTIMADO = 3;

export function estimarTokensEntrada(systemPrompt: string, pergunta: string): number {
  return Math.ceil((systemPrompt.length + pergunta.length) / CARACTERES_POR_TOKEN_ESTIMADO);
}

/** Sempre arredonda PRA CIMA -- debitar_creditos só aceita quantidade inteira, e nunca pode subcobrar. */
export function calcularCreditos(tokens: number, precoPor1kTokens: number): number {
  if (tokens <= 0 || precoPor1kTokens <= 0) return 0;
  return Math.ceil((tokens / 1000) * precoPor1kTokens);
}
