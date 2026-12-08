/**
 * Domínio `categoria` do DCTFWEB -- confirmado contra a doc oficial em 2026-12-08
 * (apicenter.estaleiro.serpro.gov.br/.../solucoes/integra-dctfweb/dctfweb/dados_de_dominio/).
 * A doc aceita tanto o número quanto o nome como string no payload -- usamos sempre o
 * número aqui (mais curto, sem ambiguidade de maiúscula/acento).
 */
export const CATEGORIA_DCTFWEB = {
  GERAL_MENSAL: 40,
  GERAL_13_SALARIO: 41,
  AFERICAO: 44,
  ESPETACULO_DESPORTIVO: 45,
  RECLAMATORIA_TRABALHISTA: 46,
  PF_MENSAL: 50,
  PF_13_SALARIO: 51,
} as const;

export type CategoriaDctfweb = (typeof CATEGORIA_DCTFWEB)[keyof typeof CATEGORIA_DCTFWEB];

const CATEGORIAS_SEM_MES = new Set<number>([CATEGORIA_DCTFWEB.GERAL_13_SALARIO, CATEGORIA_DCTFWEB.PF_13_SALARIO]);

export interface DadosPeriodoDctfweb {
  categoria: number;
  anoPA: string;
  /** Obrigatório pra toda categoria, EXCETO 13º salário (41/51) -- 13º não tem mês de apuração. */
  mesPA?: string;
  diaPA?: string;
  cnoAfericao?: string;
  numeroReciboEntrega?: string;
  numProcReclamatoria?: string;
}

/** `mesPA` só é obrigatório fora das categorias de 13º salário -- ver `CATEGORIAS_SEM_MES`. */
export function validarPeriodoDctfweb(dados: DadosPeriodoDctfweb): void {
  if (!/^\d{4}$/.test(dados.anoPA)) {
    throw new Error('anoPA deve estar no formato AAAA');
  }
  if (!CATEGORIAS_SEM_MES.has(dados.categoria) && !dados.mesPA) {
    throw new Error('mesPA é obrigatório pra essa categoria (só é dispensado em 13º salário, categoria 41/51)');
  }
}

/** Monta só os campos presentes no `dados` -- SERPRO não espera chaves `undefined`/vazias no JSON. */
export function montarDadosPeriodoDctfweb(dados: DadosPeriodoDctfweb): Record<string, unknown> {
  const corpo: Record<string, unknown> = { categoria: dados.categoria, anoPA: dados.anoPA };
  if (dados.mesPA) corpo.mesPA = dados.mesPA;
  if (dados.diaPA) corpo.diaPA = dados.diaPA;
  if (dados.cnoAfericao) corpo.cnoAfericao = dados.cnoAfericao;
  if (dados.numeroReciboEntrega) corpo.numeroReciboEntrega = dados.numeroReciboEntrega;
  if (dados.numProcReclamatoria) corpo.numProcReclamatoria = dados.numProcReclamatoria;
  return corpo;
}
