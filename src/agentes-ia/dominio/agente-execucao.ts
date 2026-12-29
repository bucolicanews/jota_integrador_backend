export type StatusExecucao = 'concluido' | 'bloqueado_seguranca' | 'erro';

/** Log de toda interação com um agente. Imutável (banco bloqueia UPDATE/DELETE até pra service role, ver 20261228000001). contadorId/empresaId sempre vêm da sessão autenticada que chamou -- nunca do texto da pergunta ou de parâmetro aceito sem checagem de posse. */
export interface AgenteExecucao {
  id: string;
  agenteId: string;
  usuarioSolicitanteId: string;
  contadorId: string;
  empresaId: string;
  recursoAnalisado: string;
  referenciaRecursoId: string | null;
  pergunta: string;
  resposta: string | null;
  fontesUtilizadas: string[];
  dadosMascaradosHash: string | null;
  status: StatusExecucao;
  provedorLlmUsado: string | null;
  modeloLlmUsado: string | null;
  tokensEntrada: number | null;
  tokensSaida: number | null;
  /** Sempre 0 quando usouChavePropria=true ou a empresa é interna_plataforma. */
  creditosDebitados: number;
  usouChavePropria: boolean;
  criadoEm: string;
}
