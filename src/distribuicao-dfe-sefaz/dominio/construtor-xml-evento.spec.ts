import { construirIdInfEvento, construirXmlEnvEvento } from './construtor-xml-evento';

const CHAVE_NFE = '35261200000000000000550010000001231000001230';

describe('construirIdInfEvento', () => {
  it('monta Id com 54 caracteres (ID + tpEvento(6) + chNFe(44) + nSeqEvento(2))', () => {
    const id = construirIdInfEvento('210210', CHAVE_NFE, 1);
    expect(id).toBe(`ID210210${CHAVE_NFE}01`);
    expect(id).toHaveLength(54);
  });

  it('preenche nSeqEvento com zero à esquerda quando < 10', () => {
    expect(construirIdInfEvento('210210', CHAVE_NFE, 3)).toMatch(/03$/);
  });
});

describe('construirXmlEnvEvento', () => {
  it('monta ciência da operação (210210) com descEvento e offset -03:00 fixo', () => {
    const { xml, idInfEvento } = construirXmlEnvEvento({
      cnpj: '00000000000001',
      chaveNFe: CHAVE_NFE,
      tpAmb: '1',
      tpEvento: '210210',
      dhEvento: new Date('2026-12-08T11:45:00.000Z'),
    });

    expect(idInfEvento).toBe(`ID210210${CHAVE_NFE}01`);
    expect(xml).toContain(`<infEvento Id="${idInfEvento}">`);
    expect(xml).toContain('<cOrgao>91</cOrgao>');
    expect(xml).toContain('<tpEvento>210210</tpEvento>');
    expect(xml).toContain('<descEvento>Ciencia da Operacao</descEvento>');
    expect(xml).toContain('<dhEvento>2026-12-08T08:45:00-03:00</dhEvento>');
    expect(xml).not.toContain('<xJust>');
  });

  it('exige justificativa pra 210240 e inclui <xJust> escapado quando presente', () => {
    expect(() =>
      construirXmlEnvEvento({ cnpj: '00000000000001', chaveNFe: CHAVE_NFE, tpAmb: '1', tpEvento: '210240' }),
    ).toThrow(/justificativa/);

    const { xml } = construirXmlEnvEvento({
      cnpj: '00000000000001',
      chaveNFe: CHAVE_NFE,
      tpAmb: '1',
      tpEvento: '210240',
      justificativa: 'Compra & venda cancelada <teste>',
    });
    expect(xml).toContain('<xJust>Compra &amp; venda cancelada &lt;teste&gt;</xJust>');
  });
});
