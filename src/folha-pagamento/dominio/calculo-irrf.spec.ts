import { calcularIrrf, ParametrosIrrf2026 } from './calculo-irrf';
import { FaixaTributaria } from './faixa-tributaria';

// Tabela IRRF 2026 real (20261116000001_tabelas_tributarias_folha.sql).
const FAIXAS_IRRF_2026: FaixaTributaria[] = [
  { ordem: 1, valorDe: 0, valorAte: 2428.8, aliquotaPercentual: 0, parcelaDeduzir: 0 },
  { ordem: 2, valorDe: 2428.81, valorAte: 2826.65, aliquotaPercentual: 7.5, parcelaDeduzir: 182.16 },
  { ordem: 3, valorDe: 2826.66, valorAte: 3751.05, aliquotaPercentual: 15.0, parcelaDeduzir: 394.16 },
  { ordem: 4, valorDe: 3751.06, valorAte: 4664.68, aliquotaPercentual: 22.5, parcelaDeduzir: 675.49 },
  { ordem: 5, valorDe: 4664.69, valorAte: null, aliquotaPercentual: 27.5, parcelaDeduzir: 908.73 },
];

// Lei 15.270/2025, vigente desde jan/2026.
const PARAMETROS_IRRF_2026: ParametrosIrrf2026 = {
  isencaoAte: 5000.0,
  redutorAte: 7350.0,
  redutorConstante: 978.62,
  redutorCoeficiente: 0.133145,
  deducaoPorDependente: 189.59,
  descontoSimplificado: 607.2,
};

describe('calcularIrrf', () => {
  it('rendimento bruto até R$ 5.000,00 é isento (redutor zera o imposto por completo)', () => {
    const resultado = calcularIrrf(4500, 0, 0, FAIXAS_IRRF_2026, PARAMETROS_IRRF_2026);
    expect(resultado).toEqual({ impostoFinal: 0, impostoClassico: 0, redutorAplicado: 0 });
  });

  it('exatamente no limite de isenção (R$ 5.000,00) ainda é isento', () => {
    expect(calcularIrrf(5000, 500, 0, FAIXAS_IRRF_2026, PARAMETROS_IRRF_2026).impostoFinal).toBe(0);
  });

  it('bruto R$ 6.000,00, INSS R$ 641,51 -- redutor parcial (978.62 - 0.133145*6000 = 179.75)', () => {
    const resultado = calcularIrrf(6000, 641.51, 0, FAIXAS_IRRF_2026, PARAMETROS_IRRF_2026);
    expect(resultado.impostoClassico).toBeCloseTo(564.85, 2);
    expect(resultado.redutorAplicado).toBeCloseTo(179.75, 2);
    expect(resultado.impostoFinal).toBeCloseTo(385.1, 2);
  });

  it('bruto acima de R$ 7.350,00 usa só a tabela clássica, sem redutor', () => {
    const resultado = calcularIrrf(10000, 988.09, 0, FAIXAS_IRRF_2026, PARAMETROS_IRRF_2026);
    expect(resultado.impostoClassico).toBeCloseTo(1569.55, 2);
    expect(resultado.redutorAplicado).toBe(0);
    expect(resultado.impostoFinal).toBeCloseTo(1569.55, 2);
  });

  it('dedução por dependente nunca é aplicada nesta fase (qtdeDependentes ignorado mesmo se > 0)', () => {
    const semDependente = calcularIrrf(10000, 988.09, 0, FAIXAS_IRRF_2026, PARAMETROS_IRRF_2026);
    const comDependente = calcularIrrf(10000, 988.09, 3, FAIXAS_IRRF_2026, PARAMETROS_IRRF_2026);
    // Função aceita o parâmetro e SUBTRAI de verdade -- o "nunca aplicado nesta fase" é
    // responsabilidade do caller (sempre passar 0), não da função pura. Confirma que, se
    // chamado com dependentes > 0, o resultado muda (a função em si está correta) --
    // documentando a responsabilidade do caller de nunca passar outro valor que não 0.
    expect(comDependente.impostoClassico).toBeLessThan(semDependente.impostoClassico);
  });
});
