export interface RespostaAgenteLlm {
  texto: string;
  tokensEntrada: number;
  tokensSaida: number;
}

/** Chamada de chat de texto a um provedor já resolvido (chave + modelo fixados na instância, ver AgenteLlmProviderFactoryPort) -- diferente do llm-provider.port.ts do agente-comprovantes, que é vision/extração de documento. */
export interface AgenteLlmPort {
  gerarResposta(systemPrompt: string, pergunta: string): Promise<RespostaAgenteLlm>;
}
