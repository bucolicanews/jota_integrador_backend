import { ProvedorLlmAgenteIa } from './agente-ia-llm-globais-repositorio.port';

export interface ResultadoCadeiaLlm {
  texto: string;
  provedorLlm: ProvedorLlmAgenteIa;
  modeloLlm: string | null;
  tokensEntrada: number;
  tokensSaida: number;
  /** true = veio de configuracoes_llm_empresa (BYOK) -- creditosDebitados é sempre 0 nesse caso. */
  usouChavePropria: boolean;
  creditosDebitados: number;
}

/**
 * Orquestra a cadeia completa: tenta BYOK da empresa primeiro (ordem crescente, nunca
 * debita crédito), senão cai pra cadeia global (chave da Jota, debita crédito por token
 * real usado -- reserva pelo pior caso antes de chamar, estorna a diferença depois,
 * nunca deixa crédito e chamada ficarem dessincronizados). Lança erro só se TODAS as
 * entradas (BYOK + global) falharem, ou se a empresa não tiver saldo nem BYOK configurado.
 */
export interface AgenteCadeiaLlmPort {
  executar(contadorId: string, empresaId: string, systemPrompt: string, pergunta: string): Promise<ResultadoCadeiaLlm>;
}

export const AGENTE_CADEIA_LLM = Symbol('AGENTE_CADEIA_LLM');
