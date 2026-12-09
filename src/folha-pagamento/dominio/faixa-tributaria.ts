/** Linha de `tabelas_tributarias_faixas` (INSS/IRRF) -- `valorAte=null` = última faixa, sem teto. */
export interface FaixaTributaria {
  ordem: number;
  valorDe: number;
  valorAte: number | null;
  aliquotaPercentual: number;
  parcelaDeduzir: number;
}

export function encontrarFaixa(base: number, faixas: FaixaTributaria[]): FaixaTributaria {
  const ordenadas = [...faixas].sort((a, b) => a.ordem - b.ordem);
  const encontrada = ordenadas.find((f) => base >= f.valorDe && (f.valorAte === null || base <= f.valorAte));
  return encontrada ?? ordenadas[ordenadas.length - 1];
}

/** Fórmula padrão brasileira "alíquota × base - parcela a deduzir" -- equivalente a somar cada faixa progressivamente, mas direto pela faixa que contém `base`. Nunca negativo. */
export function calcularImpostoProgressivo(base: number, faixas: FaixaTributaria[]): number {
  if (base <= 0) return 0;
  const faixa = encontrarFaixa(base, faixas);
  const valor = base * (faixa.aliquotaPercentual / 100) - faixa.parcelaDeduzir;
  return Math.round(Math.max(0, valor) * 100) / 100;
}
