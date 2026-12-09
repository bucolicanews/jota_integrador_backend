import { calcularFgts } from './calculo-fgts';

describe('calcularFgts', () => {
  it('8% sobre o bruto (alíquota 2026)', () => {
    expect(calcularFgts(6000, 8)).toBeCloseTo(480.0, 2);
  });

  it('zero ou negativo nunca gera FGTS', () => {
    expect(calcularFgts(0, 8)).toBe(0);
    expect(calcularFgts(-100, 8)).toBe(0);
  });
});
