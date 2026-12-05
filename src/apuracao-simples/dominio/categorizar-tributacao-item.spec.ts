import { categorizarItem, chaveQualificacoes, qualificacoesDoItem, situacaoIcms } from './categorizar-tributacao-item';

describe('categorizarItem', () => {
  it('normal quando nada foi recolhido antes', () => {
    expect(categorizarItem({ cstCsosn: '101', valorIcmsSt: 0, cstPis: '01', cstCofins: '01' })).toBe('normal');
  });

  it('icms_ja_recolhido quando CSOSN 500 (ST)', () => {
    expect(categorizarItem({ cstCsosn: '500', valorIcmsSt: 0, cstPis: '01', cstCofins: '01' })).toBe('icms_ja_recolhido');
  });

  it('pis_cofins_ja_recolhido quando CST PIS/COFINS 04 (monofásica) ou 05 (ST)', () => {
    expect(categorizarItem({ cstCsosn: '101', valorIcmsSt: 0, cstPis: '04', cstCofins: '01' })).toBe('pis_cofins_ja_recolhido');
    expect(categorizarItem({ cstCsosn: '101', valorIcmsSt: 0, cstPis: '01', cstCofins: '05' })).toBe('pis_cofins_ja_recolhido');
  });

  it('ambos_ja_recolhidos quando ICMS e PIS/COFINS já recolhidos', () => {
    expect(categorizarItem({ cstCsosn: '500', valorIcmsSt: 0, cstPis: '04', cstCofins: '01' })).toBe('ambos_ja_recolhidos');
  });
});

describe('situacaoIcms', () => {
  it('null quando nada recolhido', () => {
    expect(situacaoIcms('101', 0)).toBeNull();
  });

  it('st pra CSOSN 500', () => {
    expect(situacaoIcms('500', 0)).toBe('st');
  });

  it('monofasico pra CST 60/61/70', () => {
    expect(situacaoIcms('60', 0)).toBe('monofasico');
    expect(situacaoIcms('61', 0)).toBe('monofasico');
    expect(situacaoIcms('70', 0)).toBe('monofasico');
  });

  it('default pra st quando valorIcmsSt>0 sem CSOSN/CST específico', () => {
    expect(situacaoIcms('101', 50)).toBe('st');
  });
});

describe('qualificacoesDoItem', () => {
  it('vazio quando normal', () => {
    expect(qualificacoesDoItem({ cstCsosn: '101', valorIcmsSt: 0, cstPis: '01', cstCofins: '01' })).toEqual([]);
  });

  it('ICMS ST (1007/8) quando CSOSN 500', () => {
    expect(qualificacoesDoItem({ cstCsosn: '500', valorIcmsSt: 0, cstPis: '01', cstCofins: '01' })).toEqual([{ codigoTributo: 1007, id: 8 }]);
  });

  it('ICMS monofásico (1007/9) quando CST 61', () => {
    expect(qualificacoesDoItem({ cstCsosn: '61', valorIcmsSt: 0, cstPis: '01', cstCofins: '01' })).toEqual([{ codigoTributo: 1007, id: 9 }]);
  });

  it('PIS/COFINS ST (1005/8, 1004/8) quando CST 05', () => {
    expect(qualificacoesDoItem({ cstCsosn: '101', valorIcmsSt: 0, cstPis: '05', cstCofins: '05' })).toEqual([
      { codigoTributo: 1005, id: 8 },
      { codigoTributo: 1004, id: 8 },
    ]);
  });

  it('PIS/COFINS monofásico (1005/9, 1004/9) quando CST 04', () => {
    expect(qualificacoesDoItem({ cstCsosn: '101', valorIcmsSt: 0, cstPis: '04', cstCofins: '04' })).toEqual([
      { codigoTributo: 1005, id: 9 },
      { codigoTributo: 1004, id: 9 },
    ]);
  });

  it('combina ICMS-ST + PIS monofásico quando ambos aplicam', () => {
    expect(qualificacoesDoItem({ cstCsosn: '500', valorIcmsSt: 0, cstPis: '04', cstCofins: '01' })).toEqual([
      { codigoTributo: 1007, id: 8 },
      { codigoTributo: 1005, id: 9 },
    ]);
  });
});

describe('chaveQualificacoes', () => {
  it('vazia pra lista vazia', () => {
    expect(chaveQualificacoes([])).toBe('');
  });

  it('mesma chave independente da ordem', () => {
    const a = chaveQualificacoes([{ codigoTributo: 1005, id: 8 }, { codigoTributo: 1007, id: 8 }]);
    const b = chaveQualificacoes([{ codigoTributo: 1007, id: 8 }, { codigoTributo: 1005, id: 8 }]);
    expect(a).toBe(b);
  });

  it('chaves diferentes pra combinações diferentes', () => {
    const a = chaveQualificacoes([{ codigoTributo: 1007, id: 8 }]);
    const b = chaveQualificacoes([{ codigoTributo: 1007, id: 9 }]);
    expect(a).not.toBe(b);
  });
});
