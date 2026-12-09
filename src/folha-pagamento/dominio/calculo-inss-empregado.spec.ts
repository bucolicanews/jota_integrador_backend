import { calcularInssEmpregado } from './calculo-inss-empregado';
import { FaixaTributaria } from './faixa-tributaria';

// Tabela INSS 2026 real (20261116000001_tabelas_tributarias_folha.sql).
const FAIXAS_INSS_2026: FaixaTributaria[] = [
  { ordem: 1, valorDe: 0, valorAte: 1621.0, aliquotaPercentual: 7.5, parcelaDeduzir: 0 },
  { ordem: 2, valorDe: 1621.01, valorAte: 2902.84, aliquotaPercentual: 9.0, parcelaDeduzir: 24.32 },
  { ordem: 3, valorDe: 2902.85, valorAte: 4354.27, aliquotaPercentual: 12.0, parcelaDeduzir: 111.4 },
  { ordem: 4, valorDe: 4354.28, valorAte: 8475.55, aliquotaPercentual: 14.0, parcelaDeduzir: 198.49 },
];

describe('calcularInssEmpregado', () => {
  it('salário R$ 3.000,00 cai na faixa 3 (12%) -- 3000*0.12 - 111.40 = 248.60', () => {
    expect(calcularInssEmpregado(3000, FAIXAS_INSS_2026)).toBeCloseTo(248.6, 2);
  });

  it('salário acima do teto (R$ 10.000,00) capa em R$ 8.475,55 -- desconto máximo R$ 988,09', () => {
    expect(calcularInssEmpregado(10000, FAIXAS_INSS_2026)).toBeCloseTo(988.09, 2);
  });

  it('salário exatamente no teto dá o mesmo resultado que acima do teto', () => {
    expect(calcularInssEmpregado(8475.55, FAIXAS_INSS_2026)).toBeCloseTo(988.09, 2);
  });

  it('salário na faixa 1 (isento de parcela a deduzir)', () => {
    expect(calcularInssEmpregado(1000, FAIXAS_INSS_2026)).toBeCloseTo(75.0, 2);
  });

  it('zero ou negativo nunca gera contribuição', () => {
    expect(calcularInssEmpregado(0, FAIXAS_INSS_2026)).toBe(0);
    expect(calcularInssEmpregado(-500, FAIXAS_INSS_2026)).toBe(0);
  });
});
