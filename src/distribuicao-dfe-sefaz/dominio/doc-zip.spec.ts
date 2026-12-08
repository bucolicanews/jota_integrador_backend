import { gzipSync } from 'zlib';
import { classificarSchema, decodificarDocZip } from './doc-zip';

describe('decodificarDocZip', () => {
  it('faz o round-trip base64+gzip de volta pro XML original', () => {
    const xmlOriginal = '<resNFe><chNFe>123</chNFe></resNFe>';
    const base64 = gzipSync(Buffer.from(xmlOriginal, 'utf8')).toString('base64');

    expect(decodificarDocZip(base64)).toBe(xmlOriginal);
  });

  it('lança erro com base64 malformado', () => {
    expect(() => decodificarDocZip('não é base64 válido!!! ###')).toThrow(/gzip corrompido|base64 inválido/);
  });

  it('lança erro quando o conteúdo não é gzip de verdade', () => {
    const base64NaoGzip = Buffer.from('conteúdo qualquer sem compressão', 'utf8').toString('base64');
    expect(() => decodificarDocZip(base64NaoGzip)).toThrow(/gzip corrompido/);
  });
});

describe('classificarSchema', () => {
  it.each([
    ['resNFe_v1.01.xsd', 'resNFe'],
    ['procNFe_v4.00.xsd', 'procNFe'],
    ['resEvento_v1.01.xsd', 'resEvento'],
    ['procEventoNFe_v1.00.xsd', 'procEventoNFe'],
    ['algumSchemaDesconhecido_v1.00.xsd', 'desconhecido'],
  ])('classifica %s como %s', (schema, esperado) => {
    expect(classificarSchema(schema)).toBe(esperado);
  });
});
