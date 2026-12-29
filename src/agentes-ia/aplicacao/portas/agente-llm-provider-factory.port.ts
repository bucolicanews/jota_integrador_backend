import { ProvedorLlmAgenteIa } from './agente-ia-llm-globais-repositorio.port';
import { AgenteLlmPort } from './agente-llm.port';

export interface AgenteLlmProviderFactoryPort {
  /** Instancia o adapter certo pro provedor, com a chave já decifrada -- nunca cacheada entre chamadas (chave muda por entrada da cadeia, BYOK ou global). Lança erro se o provedor ainda não tiver adapter de chat implementado (ver agente-llm-provider.factory.ts) -- a cadeia (AgenteCadeiaLlmPort) trata isso como falha dessa entrada e tenta a próxima. */
  obter(provedor: ProvedorLlmAgenteIa, chaveApiDecifrada: string, modelo: string | null): AgenteLlmPort;
}

export const AGENTE_LLM_PROVIDER_FACTORY = Symbol('AGENTE_LLM_PROVIDER_FACTORY');
