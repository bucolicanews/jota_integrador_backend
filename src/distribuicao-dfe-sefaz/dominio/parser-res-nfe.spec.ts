import { parseResNfe } from './parser-res-nfe';

const XML_RES_NFE = `<resNFe xmlns="http://www.portalfiscal.inf.br/nfe" versao="1.01">
  <chNFe>35261200000000000000550010000001231000001230</chNFe>
  <CNPJ>00000000000001</CNPJ>
  <xNome>FORNECEDOR TESTE LTDA</xNome>
  <IE>123456789</IE>
  <dhEmi>2026-12-01T10:00:00-03:00</dhEmi>
  <tpNF>0</tpNF>
  <vNF>1500.50</vNF>
  <digVal>abc123==</digVal>
  <dhRecbto>2026-12-01T10:05:00-03:00</dhRecbto>
  <nProt>135260000001234</nProt>
  <cSitNFe>1</cSitNFe>
</resNFe>`;

describe('parseResNfe', () => {
  it('extrai os campos do resumo', () => {
    const resumo = parseResNfe(XML_RES_NFE);
    expect(resumo).toEqual({
      chaveAcesso: '35261200000000000000550010000001231000001230',
      cnpjEmitente: '00000000000001',
      nomeEmitente: 'FORNECEDOR TESTE LTDA',
      dataEmissao: '2026-12-01T10:00:00-03:00',
      valorTotal: 1500.5,
      situacao: '1',
    });
  });

  it('rejeita XML sem chNFe', () => {
    expect(() => parseResNfe('<resNFe><xNome>sem chave</xNome></resNFe>')).toThrow(/chNFe ausente/);
  });
});
