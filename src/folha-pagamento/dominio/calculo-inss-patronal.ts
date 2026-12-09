export interface ResultadoEncargosPatronais {
  inssPatronal: number;
  rat: number;
  terceiros: number;
}

/**
 * INSS patronal (nacional fixo, hoje 20%) + RAT (1/2/3% ajustado pelo FAP da empresa) +
 * "terceiros" (Sistema S/INCRA/salário-educação, varia por FPAS/CNAE) -- todos flat sobre
 * o bruto, nenhum progressivo. Só chamar quando `devePagarInssPatronal` (gate-inss-
 * patronal.ts) confirmar que a empresa deve pagar -- `ratPercentual`/`terceirosPercentual`
 * nunca devem chegar aqui como 0 "default", são sempre informados pelo contador.
 */
export function calcularEncargosPatronais(
  rendimentoBruto: number,
  aliquotaInssPatronal: number,
  ratPercentual: number,
  fapAjuste: number,
  terceirosPercentual: number,
): ResultadoEncargosPatronais {
  const arredondar = (valor: number) => Math.round(valor * 100) / 100;
  if (rendimentoBruto <= 0) return { inssPatronal: 0, rat: 0, terceiros: 0 };
  return {
    inssPatronal: arredondar(rendimentoBruto * (aliquotaInssPatronal / 100)),
    rat: arredondar(rendimentoBruto * (ratPercentual / 100) * fapAjuste),
    terceiros: arredondar(rendimentoBruto * (terceirosPercentual / 100)),
  };
}
