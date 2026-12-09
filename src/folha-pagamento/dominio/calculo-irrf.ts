import { calcularImpostoProgressivo, FaixaTributaria } from './faixa-tributaria';

/** `parametros` jsonb da tabela_tributaria tipo='irrf' (ver 20261116000001_tabelas_tributarias_folha.sql). */
export interface ParametrosIrrf2026 {
  isencaoAte: number;
  redutorAte: number;
  redutorConstante: number;
  redutorCoeficiente: number;
  deducaoPorDependente: number;
  /** Existe no parâmetro mas NUNCA é lido por esta função -- ver comentário abaixo. */
  descontoSimplificado: number;
}

export interface ResultadoIrrf {
  impostoFinal: number;
  impostoClassico: number;
  redutorAplicado: number;
}

/**
 * IRRF do empregado, 2026 -- Lei 15.270/2025 criou um redutor ADICIONAL sobre o imposto já
 * calculado pela tabela clássica (nunca muda a base de cálculo). Ordem FIXA, não reordenar:
 * 1. Rendimento bruto ≤ `isencaoAte` (R$5.000) -> imposto zero, nem calcula a tabela clássica.
 * 2. Base = bruto - INSS - dependentes×dedução (dependente SEMPRE 0 nesta fase -- IRRF
 *    dependente-aware fora de escopo, `qtdeDependentes` existe em `funcionarios` mas não é
 *    lido aqui, ver plano).
 * 3. Imposto clássico pela tabela de 5 faixas (`calcularImpostoProgressivo`).
 * 4. Bruto ≤ `redutorAte` (R$7.350) -> redutor = `redutorConstante - redutorCoeficiente×bruto`
 *    (NOTA: o redutor usa o RENDIMENTO BRUTO, não a base pós-INSS/dependente) -> imposto
 *    final = max(0, clássico - redutor).
 * 5. Bruto > redutorAte -> imposto final = clássico, sem redução.
 *
 * `parametros.descontoSimplificado` (R$607,20) NUNCA é aplicado aqui -- é uma dedução
 * ALTERNATIVA à itemizada (INSS+dependente), não cumulativa com ela. Aplicar os dois juntos
 * seria dedução dupla. Decidir qual regra prevalece é pendência de validação com contador,
 * não resolvida nesta fase.
 */
export function calcularIrrf(
  rendimentoBruto: number,
  inssEmpregado: number,
  qtdeDependentes: number,
  faixas: FaixaTributaria[],
  parametros: ParametrosIrrf2026,
): ResultadoIrrf {
  if (rendimentoBruto <= parametros.isencaoAte) {
    return { impostoFinal: 0, impostoClassico: 0, redutorAplicado: 0 };
  }

  const base = Math.max(0, rendimentoBruto - inssEmpregado - qtdeDependentes * parametros.deducaoPorDependente);
  const impostoClassico = calcularImpostoProgressivo(base, faixas);

  if (rendimentoBruto <= parametros.redutorAte) {
    const redutor = Math.max(0, parametros.redutorConstante - parametros.redutorCoeficiente * rendimentoBruto);
    const impostoFinal = Math.round(Math.max(0, impostoClassico - redutor) * 100) / 100;
    return { impostoFinal, impostoClassico, redutorAplicado: Math.min(redutor, impostoClassico) };
  }

  return { impostoFinal: impostoClassico, impostoClassico, redutorAplicado: 0 };
}
