/**
 * Categoriza se o ICMS ou o PIS/COFINS de um item de nota fiscal já foi recolhido por
 * terceiro (substituição tributária ou monofásico) -- nesse caso a Resolução CGSN 140/2018
 * exclui a parcela daquele tributo da alíquota efetiva aplicada à receita no mês (mecanismo
 * confirmado via pesquisa; número exato do artigo não confirmado com certeza total --
 * conferir com contador antes de citar em material oficial).
 *
 * CST de PIS/COFINS pra OPERAÇÃO DE SAÍDA (venda) vai de 01 a 09, mais 49/99 -- confirmado
 * contra 3 fontes convergentes (manual de prefeitura, tabela Exatos, Brasil NFe):
 *   01/02/03 = tributação normal
 *   04 = monofásica, revenda com alíquota zero  -> já recolhido
 *   05 = substituição tributária                -> já recolhido
 *   06/07/08/09 = alíquota zero/isenta/sem incidência/suspensão -- NÃO é necessariamente
 *     ST/monofásico (pode ser alíquota zero por outro motivo legal, ex. cesta básica).
 *     Tratado como "normal" por padrão conservador (não desconta parcela do DAS). Se o
 *     contador identificar que algum CFOP/CST da carteira de um cliente real é de fato
 *     monofásico disfarçado de alíquota-zero, isso é ajuste manual, não automático.
 *   49/99 = outras saídas/operações -- normal, default conservador.
 */
export function pisCofinsJaRecolhido(cstPis: string | null, cstCofins: string | null): boolean {
  const CODIGOS_JA_RECOLHIDO = new Set(['04', '05']);
  return CODIGOS_JA_RECOLHIDO.has(cstPis ?? '') || CODIGOS_JA_RECOLHIDO.has(cstCofins ?? '');
}

/**
 * ICMS já recolhido por ST/monofásico -- `valorIcmsSt > 0` já é o sinal mais direto (o
 * parser unifica vICMSST/vICMSMonoRet/vICMSSTRet nesse campo, ver parser-xml-nfe.ts).
 * CSOSN 500 ("ICMS cobrado anteriormente por ST ou por antecipação") é o caso em que o
 * emitente do Simples revende produto que já chegou com ICMS retido, mas pode vir sem
 * valor de ICMS-ST destacado nesse item específico. CST 60/61/70 = monofásico combustível
 * já cobrado anteriormente/com redução (ver comentário de `ItemNotaFiscalExtraido.cstCsosn`)
 * -- mesma situação, checados junto pra `icmsJaRecolhido` cobrir os dois; `situacaoIcms`
 * (abaixo) é quem distingue ST de monofásico pra qualificação tributária do PGDAS-D.
 */
const CST_CSOSN_ICMS_JA_RECOLHIDO = new Set(['500', '60', '61', '70']);

export function icmsJaRecolhido(cstCsosn: string | null, valorIcmsSt: number): boolean {
  return valorIcmsSt > 0 || CST_CSOSN_ICMS_JA_RECOLHIDO.has(cstCsosn ?? '');
}

/**
 * ST vs monofásico de ICMS SÃO distinguíveis pelo `cstCsosn`, apesar do `valorIcmsSt`
 * (parser) unificar os valores: CSOSN 500 = "ICMS cobrado anteriormente por ST" (CSOSN,
 * emitente Simples); CST 60/61/70 = monofásico combustível já cobrado anteriormente/com
 * redução (ver comentário de `ItemNotaFiscalExtraido.cstCsosn`). Qualquer outro código
 * normal com `valorIcmsSt > 0` (ex. item chegou com ST de operação anterior mas o cstCsosn
 * do item em si não é 500/60/61/70) é tratado como ST por padrão -- é o caso mais comum,
 * monofásico sem um desses CST/CSOSN explícitos seria uma exceção a confirmar caso a caso.
 */
export function situacaoIcms(cstCsosn: string | null, valorIcmsSt: number): 'st' | 'monofasico' | null {
  if (!icmsJaRecolhido(cstCsosn, valorIcmsSt)) return null;
  return cstCsosn === '60' || cstCsosn === '61' || cstCsosn === '70' ? 'monofasico' : 'st';
}

export type CategoriaTributacaoItem = 'normal' | 'icms_ja_recolhido' | 'pis_cofins_ja_recolhido' | 'ambos_ja_recolhidos';

export function categorizarItem(dados: { cstCsosn: string | null; valorIcmsSt: number; cstPis: string | null; cstCofins: string | null }): CategoriaTributacaoItem {
  const icms = icmsJaRecolhido(dados.cstCsosn, dados.valorIcmsSt);
  const pisCofins = pisCofinsJaRecolhido(dados.cstPis, dados.cstCofins);
  if (icms && pisCofins) return 'ambos_ja_recolhidos';
  if (icms) return 'icms_ja_recolhido';
  if (pisCofins) return 'pis_cofins_ja_recolhido';
  return 'normal';
}

/** `codigoTributo`/`id` do PGDAS-D (TRANSDECLARACAO11) -- confirmado contra a doc oficial
 * (apicenter.estaleiro.serpro.gov.br/.../integra-sn/pgdasd/dados_de_dominio/, 2026-12-05). */
export const CODIGO_TRIBUTO_PGDASD = { PIS: 1005, COFINS: 1004, ICMS: 1007, ISS: 1010 } as const;
export const ID_QUALIFICACAO_PGDASD = { SUBSTITUICAO_TRIBUTARIA: 8, TRIBUTACAO_MONOFASICA: 9, ANTECIPACAO_COM_ENCERRAMENTO: 10, RETENCAO_ISS: 11 } as const;

export interface QualificacaoTributariaItem {
  codigoTributo: number;
  id: number;
}

/**
 * Qualificações tributárias reais do item, pro payload de transmissão (`receitasAtividade[].qualificacoesTributarias`).
 * ICMS via `situacaoIcms` (CSOSN 500 = ST, CST 60/61/70 = monofásico). PIS e COFINS são
 * distinguíveis por CST (04=monofásica→9, 05=ST→8, já usados em `pisCofinsJaRecolhido`) --
 * cada um gera sua própria entrada quando aplicável.
 */
export function qualificacoesDoItem(dados: { cstCsosn: string | null; valorIcmsSt: number; cstPis: string | null; cstCofins: string | null }): QualificacaoTributariaItem[] {
  const quals: QualificacaoTributariaItem[] = [];
  const icms = situacaoIcms(dados.cstCsosn, dados.valorIcmsSt);
  if (icms === 'st') quals.push({ codigoTributo: CODIGO_TRIBUTO_PGDASD.ICMS, id: ID_QUALIFICACAO_PGDASD.SUBSTITUICAO_TRIBUTARIA });
  if (icms === 'monofasico') quals.push({ codigoTributo: CODIGO_TRIBUTO_PGDASD.ICMS, id: ID_QUALIFICACAO_PGDASD.TRIBUTACAO_MONOFASICA });
  if (dados.cstPis === '05') quals.push({ codigoTributo: CODIGO_TRIBUTO_PGDASD.PIS, id: ID_QUALIFICACAO_PGDASD.SUBSTITUICAO_TRIBUTARIA });
  if (dados.cstPis === '04') quals.push({ codigoTributo: CODIGO_TRIBUTO_PGDASD.PIS, id: ID_QUALIFICACAO_PGDASD.TRIBUTACAO_MONOFASICA });
  if (dados.cstCofins === '05') quals.push({ codigoTributo: CODIGO_TRIBUTO_PGDASD.COFINS, id: ID_QUALIFICACAO_PGDASD.SUBSTITUICAO_TRIBUTARIA });
  if (dados.cstCofins === '04') quals.push({ codigoTributo: CODIGO_TRIBUTO_PGDASD.COFINS, id: ID_QUALIFICACAO_PGDASD.TRIBUTACAO_MONOFASICA });
  return quals;
}

/** Chave estável pra agrupar itens com a mesma combinação de qualificações (mesmo conjunto, independente de ordem). */
export function chaveQualificacoes(quals: QualificacaoTributariaItem[]): string {
  return quals
    .map((q) => `${q.codigoTributo}:${q.id}`)
    .sort()
    .join('|');
}
