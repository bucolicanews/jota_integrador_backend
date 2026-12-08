import { parseEventoNfe } from './parser-evento-nfe';

const XML_RES_EVENTO = `<resEvento xmlns="http://www.portalfiscal.inf.br/nfe" versao="1.01">
  <chNFe>35261200000000000000550010000001231000001230</chNFe>
  <CNPJDest>00000000000001</CNPJDest>
  <dhEvento>2026-12-08T08:45:00-03:00</dhEvento>
  <tpEvento>210210</tpEvento>
  <nSeqEvento>1</nSeqEvento>
  <xEvento>Ciencia da Operacao</xEvento>
  <nProt>135260000005678</nProt>
</resEvento>`;

const XML_PROC_EVENTO = `<procEventoNFe xmlns="http://www.portalfiscal.inf.br/nfe" versao="1.00">
  <evento versao="1.00">
    <infEvento Id="ID110111352612000000000000005500100000012310000012300001">
      <cOrgao>91</cOrgao>
      <tpAmb>1</tpAmb>
      <CNPJ>00000000000001</CNPJ>
      <chNFe>35261200000000000000550010000001231000001230</chNFe>
      <dhEvento>2026-12-08T09:00:00-03:00</dhEvento>
      <tpEvento>110111</tpEvento>
      <nSeqEvento>1</nSeqEvento>
      <verEvento>1.00</verEvento>
    </infEvento>
  </evento>
  <retEvento versao="1.00">
    <infEvento>
      <cStat>135</cStat>
      <nProt>135260000009999</nProt>
    </infEvento>
  </retEvento>
</procEventoNFe>`;

describe('parseEventoNfe', () => {
  it('extrai de um resEvento solto', () => {
    expect(parseEventoNfe(XML_RES_EVENTO)).toEqual({
      chaveAcesso: '35261200000000000000550010000001231000001230',
      tipoEvento: '210210',
      numeroSequencial: 1,
      dataEvento: '2026-12-08T08:45:00-03:00',
      protocolo: '135260000005678',
    });
  });

  it('extrai de um procEventoNFe (cancelamento), pegando protocolo do retEvento', () => {
    expect(parseEventoNfe(XML_PROC_EVENTO)).toEqual({
      chaveAcesso: '35261200000000000000550010000001231000001230',
      tipoEvento: '110111',
      numeroSequencial: 1,
      dataEvento: '2026-12-08T09:00:00-03:00',
      protocolo: '135260000009999',
    });
  });

  it('rejeita XML que não é nenhum dos dois formatos', () => {
    expect(() => parseEventoNfe('<outraCoisa/>')).toThrow(/chNFe ausente/);
  });
});
