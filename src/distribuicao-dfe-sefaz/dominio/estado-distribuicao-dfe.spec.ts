import { padNsu } from './estado-distribuicao-dfe';

describe('padNsu', () => {
  it('preenche com zero à esquerda até 15 dígitos', () => {
    expect(padNsu(0)).toBe('000000000000000');
    expect(padNsu('123')).toBe('000000000000123');
  });

  it('mantém inalterado quando já tem 15 dígitos', () => {
    expect(padNsu('000000000012345')).toBe('000000000012345');
  });

  it('aceita o NSU máximo de 15 dígitos sem truncar', () => {
    expect(padNsu('999999999999999')).toBe('999999999999999');
  });

  it('rejeita valor não-numérico', () => {
    expect(() => padNsu('abc')).toThrow(/dígitos/);
    expect(() => padNsu('12a')).toThrow(/dígitos/);
  });

  it('rejeita NSU com mais de 15 dígitos', () => {
    expect(() => padNsu('1234567890123456')).toThrow(/15 dígitos/);
  });
});
