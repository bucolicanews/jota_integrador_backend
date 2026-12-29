import { ProvedorLlmAgenteIa } from './agente-ia-llm-globais-repositorio.port';

export interface PrecoTokenLlm {
  id: string;
  provedorLlm: ProvedorLlmAgenteIa;
  modelo: string;
  creditosPor1kTokensEntrada: number;
  creditosPor1kTokensSaida: number;
  ativo: boolean;
  atualizadoPor: string;
  atualizadoEm: string;
}

export interface DadosPrecoTokenLlm {
  provedorLlm: ProvedorLlmAgenteIa;
  modelo: string;
  creditosPor1kTokensEntrada: number;
  creditosPor1kTokensSaida: number;
  atualizadoPor: string;
}

export interface AgenteIaPrecosTokensRepositorioPort {
  listar(): Promise<PrecoTokenLlm[]>;
  /** null = sem preço confirmado pra esse provedor+modelo -- chamador nunca debita "no escuro", trata como entrada indisponível na cadeia global. */
  obterPorProvedorModelo(provedorLlm: ProvedorLlmAgenteIa, modelo: string | null): Promise<PrecoTokenLlm | null>;
  /** Upsert por (provedorLlm, modelo) -- preço é catálogo simples, não precisa de fluxo de criar/editar separado. */
  definir(dados: DadosPrecoTokenLlm): Promise<PrecoTokenLlm>;
  remover(id: string): Promise<void>;
}

export const AGENTE_IA_PRECOS_TOKENS_REPOSITORIO = Symbol('AGENTE_IA_PRECOS_TOKENS_REPOSITORIO');
