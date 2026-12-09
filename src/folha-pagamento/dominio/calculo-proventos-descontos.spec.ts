import { calcularDescontoFaltas, calcularValorHoraExtra } from './calculo-proventos-descontos';

describe('calcularValorHoraExtra', () => {
  it('salário R$ 2.200,00, 220h mensais, 120min (2h) extras a 50%', () => {
    // valorHora = 2200/220 = 10.00; 2h * 10.00 * 1.5 = 30.00
    expect(calcularValorHoraExtra(2200, 220, 120, 50)).toBeCloseTo(30.0, 2);
  });

  it('extra a 100%', () => {
    expect(calcularValorHoraExtra(2200, 220, 120, 100)).toBeCloseTo(40.0, 2);
  });

  it('sem minutos extras não gera valor', () => {
    expect(calcularValorHoraExtra(2200, 220, 0, 50)).toBe(0);
  });
});

describe('calcularDescontoFaltas', () => {
  it('salário R$ 3.000,00, 2 dias de falta -- (3000/30)*2 = 200.00', () => {
    expect(calcularDescontoFaltas(3000, 2)).toBeCloseTo(200.0, 2);
  });

  it('sem faltas não gera desconto', () => {
    expect(calcularDescontoFaltas(3000, 0)).toBe(0);
  });
});
