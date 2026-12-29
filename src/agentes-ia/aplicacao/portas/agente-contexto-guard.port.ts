/**
 * Monta o contexto de dado interno que vai pro prompt do LLM -- único ponto do sistema que
 * tem permissão de ler tabela de domínio em nome de um agente. Implementação (ver
 * infraestrutura/agente-contexto-guard.service.ts) SEMPRE filtra por empresaId, hardcoded,
 * nunca configurável via agente_contexto_permitido -- isso é o que fecha o vetor de cruzar
 * dado entre tenants mesmo que a allowlist de tabela/coluna esteja certa.
 */
export interface AgenteContextoGuardPort {
  /** Retorna o contexto já formatado (texto simples, pronto pra concatenar no prompt) e o hash do que foi enviado (auditoria, nunca o payload bruto em log/tabela). */
  montarContexto(agenteId: string, empresaId: string): Promise<{ textoContexto: string; hash: string }>;
}

export const AGENTE_CONTEXTO_GUARD = Symbol('AGENTE_CONTEXTO_GUARD');
