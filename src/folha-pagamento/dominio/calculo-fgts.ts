/** FGTS -- percentual fixo (8% em 2026) sobre o bruto, sem faixa. Função pura própria do módulo -- não reaproveita o método privado homônimo de `ImportarRemuneracaoEsocialUseCase` (fica intocado). */
export function calcularFgts(rendimentoBruto: number, aliquotaPercentual: number): number {
  if (rendimentoBruto <= 0) return 0;
  return Math.round(rendimentoBruto * (aliquotaPercentual / 100) * 100) / 100;
}
