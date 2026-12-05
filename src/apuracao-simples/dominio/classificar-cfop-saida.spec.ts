import { cfopIndicaIcmsSt, temDivergenciaCfopCst } from './classificar-cfop-saida';

describe('cfopIndicaIcmsSt', () => {
  it('true pros CFOP de ST conhecidos (dentro e fora do estado)', () => {
    for (const cfop of ['5401', '5402', '5403', '5405', '6401', '6402', '6403', '6405']) {
      expect(cfopIndicaIcmsSt(cfop)).toBe(true);
    }
  });

  it('false pra CFOP de venda normal', () => {
    expect(cfopIndicaIcmsSt('5102')).toBe(false);
    expect(cfopIndicaIcmsSt('6102')).toBe(false);
  });
});

describe('temDivergenciaCfopCst', () => {
  it('sem divergência quando os dois concordam que tem ST', () => {
    expect(temDivergenciaCfopCst('5401', true)).toBe(false);
  });

  it('sem divergência quando os dois concordam que não tem ST', () => {
    expect(temDivergenciaCfopCst('5102', false)).toBe(false);
  });

  it('divergência quando CST diz ST mas CFOP não é de ST', () => {
    expect(temDivergenciaCfopCst('5102', true)).toBe(true);
  });

  it('divergência quando CFOP é de ST mas CST não indica recolhimento', () => {
    expect(temDivergenciaCfopCst('5401', false)).toBe(true);
  });
});
