export interface RegistroHistoricoConsulta {
  id: string;
  idServico: string;
  resultado: Record<string, unknown>;
  criadoEm: string;
}

export const HISTORICO_CONSULTAS_SERVICO = Symbol('HISTORICO_CONSULTAS_SERVICO');

/**
 * Histórico reaproveitável das consultas avançadas de DAS/PGMEI/PAGTOWEB -- cada
 * chamada bem-sucedida aos serviços de gap (CONSULTIMADECREC14, GERARDASCODBARRA22,
 * ATUBENEFICIO23, DIVIDAATIVA24, COMPARRECADACAO72, CONTACONSDOCARRPG73) grava uma linha
 * aqui pra reabrir/baixar depois sem chamar o SERPRO de novo. Diferente de
 * ConsultasSerproRepositorioPort (log de auditoria sucesso/erro, sem o resultado em si).
 */
export interface HistoricoConsultasServicoPort {
  salvar(empresaId: string, idServico: string, resultado: Record<string, unknown>): Promise<RegistroHistoricoConsulta>;
  listar(empresaId: string, idServico: string): Promise<RegistroHistoricoConsulta[]>;
}
