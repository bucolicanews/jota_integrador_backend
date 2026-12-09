import { calcularImpostoProgressivo, FaixaTributaria } from './faixa-tributaria';

/**
 * INSS do empregado -- progressivo por faixa (tabela 2026: 4 faixas, teto R$8.475,55).
 * Teto = `valorAte` da última faixa -- contribuição nunca passa do valor calculado
 * exatamente no teto, mesmo pra salário maior (`baseEfetiva` capada antes de buscar a
 * faixa).
 */
export function calcularInssEmpregado(salarioBruto: number, faixas: FaixaTributaria[]): number {
  if (salarioBruto <= 0 || faixas.length === 0) return 0;
  const ordenadas = [...faixas].sort((a, b) => a.ordem - b.ordem);
  const teto = ordenadas[ordenadas.length - 1].valorAte;
  const baseEfetiva = teto !== null ? Math.min(salarioBruto, teto) : salarioBruto;
  return calcularImpostoProgressivo(baseEfetiva, faixas);
}
