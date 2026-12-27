/** Contrato único que os 4 adapters de LLM (Anthropic/OpenAI/Grok/Gemini) devolvem -- mesmo schema de prompt/saída independente do provedor configurado por empresa. */
export interface DadosExtraidosComprovante {
  valor: number;
  data: string;
  categoriaSugerida: string;
  descricaoSugerida: string;
  /** 0 a 1 -- confiança da própria LLM na extração, usada só como informação pro humano na revisão, nunca pra decidir postar sozinho (confirmação é sempre manual). */
  confianca: number;
}
