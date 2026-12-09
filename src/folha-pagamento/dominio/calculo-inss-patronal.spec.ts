import { calcularEncargosPatronais } from './calculo-inss-patronal';

describe('calcularEncargosPatronais', () => {
  it('Lucro Presumido, RAT 2%, FAP 1.3, terceiros 5.8% sobre bruto R$ 6.000,00', () => {
    const resultado = calcularEncargosPatronais(6000, 20, 2, 1.3, 5.8);
    expect(resultado.inssPatronal).toBeCloseTo(1200.0, 2);
    expect(resultado.rat).toBeCloseTo(156.0, 2); // 6000 * 0.02 * 1.3
    expect(resultado.terceiros).toBeCloseTo(348.0, 2); // 6000 * 0.058
  });

  it('FAP neutro (1.00) não altera o RAT', () => {
    expect(calcularEncargosPatronais(6000, 20, 3, 1.0, 5.8).rat).toBeCloseTo(180.0, 2);
  });

  it('zero ou negativo nunca gera encargo', () => {
    expect(calcularEncargosPatronais(0, 20, 2, 1.0, 5.8)).toEqual({ inssPatronal: 0, rat: 0, terceiros: 0 });
  });
});
