import { CalculoFolhaBloqueadoError, devePagarInssPatronal } from './gate-inss-patronal';

describe('devePagarInssPatronal', () => {
  it('Simples Nacional Anexo III é isento (substituído pelo DAS)', () => {
    expect(devePagarInssPatronal('simples_nacional', 'III')).toBe(false);
  });

  it('Simples Nacional Anexo IV paga por fora', () => {
    expect(devePagarInssPatronal('simples_nacional', 'IV')).toBe(true);
  });

  it('Simples Nacional sem anexo informado bloqueia com erro explícito', () => {
    expect(() => devePagarInssPatronal('simples_nacional', null)).toThrow(CalculoFolhaBloqueadoError);
  });

  it('Lucro Presumido/Real/Arbitrado sempre pagam', () => {
    expect(devePagarInssPatronal('lucro_presumido', null)).toBe(true);
    expect(devePagarInssPatronal('lucro_real', null)).toBe(true);
    expect(devePagarInssPatronal('lucro_arbitrado', null)).toBe(true);
  });

  it('MEI bloqueia com erro explícito -- mecanismo não implementado', () => {
    expect(() => devePagarInssPatronal('mei', null)).toThrow(CalculoFolhaBloqueadoError);
  });
});
