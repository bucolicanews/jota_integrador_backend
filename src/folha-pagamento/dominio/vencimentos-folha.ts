/**
 * `competencia` em 'AAAA-MM'. `dia` é o dia do MÊS SEGUINTE à competência -- construído de
 * propósito usando o índice de mês 0-based do `Date` do JS: passar o mês 1-indexed da
 * competência como índice (0-based) aponta automaticamente pro mês seguinte. Sem
 * calendário de feriados/fins de semana nesta fase -- datas legais "até o 5º/7º/20º dia
 * ÚTIL" são aproximadas aqui como dia corrido.
 */
export function diaDoMesSeguinte(competencia: string, dia: number): string {
  const [ano, mes] = competencia.split('-').map(Number);
  return new Date(Date.UTC(ano, mes, dia)).toISOString().slice(0, 10);
}

/** CLT art. 459 -- salário até o 5º dia útil do mês seguinte (aproximado como dia corrido). */
export const VENCIMENTO_SALARIO_DIA = 5;
/** FGTS -- dia 7 do mês seguinte (GFIP/guia FGTS). */
export const VENCIMENTO_FGTS_DIA = 7;
/** INSS (GPS) -- dia 20 do mês seguinte. */
export const VENCIMENTO_INSS_DIA = 20;
/** IRRF (DARF cód. 0561) -- dia 20 do mês seguinte. */
export const VENCIMENTO_IRRF_DIA = 20;
/** INSS patronal/RAT/terceiros -- mesma guia GPS do INSS empregado, dia 20. */
export const VENCIMENTO_INSS_PATRONAL_DIA = 20;
