/**
 * Catálogo dos 4 programas de parcelamento do MEI (PARCMEI/PARCMEI-ESP/PERTMEI/RELPMEI)
 * -- mesmos 5 serviços em todos, só muda o idSistema e o sufixo numérico do idServico
 * (20x/21x/22x/23x, confirmado contra a doc oficial em 2026-12-02,
 * apicenter.estaleiro.serpro.gov.br/.../integra-parcelamento/). PARCMEI-ESP/PERTMEI/
 * RELPMEI nunca testados contra o SERPRO -- só PARCMEI teve os 5 payloads lidos
 * individualmente na doc; os outros 3 seguem o mesmo padrão por analogia (PARCELASPARAGERAR
 * e DETPAGTOPARC de PERTMEI/RELPMEI são inferidos pelo padrão de sufixo, não confirmados
 * um por um na doc).
 */
export type ProgramaParcelamentoMei = 'PARCMEI' | 'PARCMEI-ESP' | 'PERTMEI' | 'RELPMEI';

export const PROGRAMAS_PARCELAMENTO_MEI: ProgramaParcelamentoMei[] = ['PARCMEI', 'PARCMEI-ESP', 'PERTMEI', 'RELPMEI'];

interface IdsServicoParcelamentoMei {
  gerarDas: string;
  parcelasParaGerar: string;
  pedidosParc: string;
  obterParc: string;
  detPagtoParc: string;
}

const CATALOGO: Record<ProgramaParcelamentoMei, IdsServicoParcelamentoMei> = {
  PARCMEI: { gerarDas: 'GERARDAS201', parcelasParaGerar: 'PARCELASPARAGERAR202', pedidosParc: 'PEDIDOSPARC203', obterParc: 'OBTERPARC204', detPagtoParc: 'DETPAGTOPARC205' },
  'PARCMEI-ESP': { gerarDas: 'GERARDAS211', parcelasParaGerar: 'PARCELASPARAGERAR212', pedidosParc: 'PEDIDOSPARC213', obterParc: 'OBTERPARC214', detPagtoParc: 'DETPAGTOPARC215' },
  PERTMEI: { gerarDas: 'GERARDAS221', parcelasParaGerar: 'PARCELASPARAGERAR222', pedidosParc: 'PEDIDOSPARC223', obterParc: 'OBTERPARC224', detPagtoParc: 'DETPAGTOPARC225' },
  RELPMEI: { gerarDas: 'GERARDAS231', parcelasParaGerar: 'PARCELASPARAGERAR232', pedidosParc: 'PEDIDOSPARC233', obterParc: 'OBTERPARC234', detPagtoParc: 'DETPAGTOPARC235' },
};

export function idsServicoParcelamentoMei(programa: ProgramaParcelamentoMei): IdsServicoParcelamentoMei {
  return CATALOGO[programa];
}

export function validarProgramaParcelamentoMei(valor: string): ProgramaParcelamentoMei {
  if (!PROGRAMAS_PARCELAMENTO_MEI.includes(valor as ProgramaParcelamentoMei)) {
    throw new Error(`Programa de parcelamento MEI inválido: "${valor}" -- esperado um de ${PROGRAMAS_PARCELAMENTO_MEI.join(', ')}`);
  }
  return valor as ProgramaParcelamentoMei;
}
