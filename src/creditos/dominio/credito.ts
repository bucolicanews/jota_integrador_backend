/**
 * Custo em créditos por operação -- catálogo do plano original do produto
 * (`may_memory/28-JotaIntegradorFiscal/primeiroPlano.md`). Nunca exposto ao usuário
 * final de forma granular (docs/UX-UI.md: "operações fiscais incluídas no plano"),
 * só usado internamente pra saber quanto debitar.
 */
export const CUSTO_POR_OPERACAO: Record<string, number> = {
  CONSULTA_CNPJ: 1,
  CONSULTA_SIMPLES: 2,
  PGDAS: 3,
  DAS: 2,
  CAIXA_POSTAL: 2,
  DOCUMENTO_FISCAL: 1,
  BAIXAR_XML: 1,
  RELATORIO: 2,
  CCMEI: 1,
  CONSULTA_PAGAMENTO_DAS: 1,
  PROCURACOES: 1,
  // Serviços SERPRO novos (2026-12-02) sem classe de preço já existente -- ação
  // genuinamente diferente das já catalogadas, preço próprio em vez de emprestar de outra.
  ATUALIZAR_BENEFICIO_MEI: 2,
  CONSULTA_DIVIDA_ATIVA: 1,
  COMPROVANTE_ARRECADACAO: 1,
  // DASNSIMEI (declaração anual do MEI) -- mesmo preço pra Declarar/Consultar/Emitir
  // excesso, mesma lógica de PGDAS cobrir TRANSDECLARACAO11/CONSULTIMADECREC14.
  DASN_SIMEI: 3,
  // Parcelamento MEI (PARCMEI/PARCMEI-ESP/PERTMEI/RELPMEI) -- 1 preço de consulta
  // (listar pedidos/parcelas, obter parcelamento, detalhe de pagamento) e 1 de emissão
  // de DAS, compartilhados pelos 4 programas (mesma ação, só muda o idSistema).
  PARCELAMENTO_MEI_CONSULTA: 1,
  PARCELAMENTO_MEI_EMITIR: 2,
  // DEFIS (declaração anual Simples Nacional ME/EPP) -- mesmo preço pra Transmitir/
  // Consultar declarações/Consultar última/Consultar por id, igual padrão DASN_SIMEI.
  DEFIS: 3,
  // DCTFWEB (declaração mensal/13º de débitos federais previdenciários) -- mesmo preço
  // compartilhado pelos 5 serviços (gerar guia/consultar recibo/consultar completa/
  // consultar xml/transmitir), mesma lógica de DEFIS/DASN_SIMEI.
  DCTFWEB: 3,
};

export function custoDaOperacao(tipoOperacao: string): number {
  const custo = CUSTO_POR_OPERACAO[tipoOperacao];
  if (custo === undefined) {
    throw new Error(`Operação "${tipoOperacao}" sem custo definido no catálogo de créditos`);
  }
  return custo;
}
