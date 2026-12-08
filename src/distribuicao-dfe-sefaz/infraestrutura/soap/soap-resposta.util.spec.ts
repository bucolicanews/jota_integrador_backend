import { extrairNoXmlOuEscapado } from './soap-resposta.util';

describe('extrairNoXmlOuEscapado', () => {
  it('extrai quando o conteúdo vem como XML literal aninhado dentro de qualquer wrapper', () => {
    const resposta = `<?xml version="1.0"?>
      <soap:Envelope xmlns:soap="http://www.w3.org/2003/05/soap-envelope">
        <soap:Body>
          <nfeDistDFeInteresseResponse xmlns="x">
            <nfeDistDFeInteresseResult>
              <retDistDFeInt versao="1.01">
                <cStat>138</cStat>
                <xMotivo>Documento localizado</xMotivo>
              </retDistDFeInt>
            </nfeDistDFeInteresseResult>
          </nfeDistDFeInteresseResponse>
        </soap:Body>
      </soap:Envelope>`;

    const no = extrairNoXmlOuEscapado(resposta, 'retDistDFeInt');
    expect(no.cStat).toBe('138');
    expect(no.xMotivo).toBe('Documento localizado');
  });

  it('extrai quando o conteúdo vem como string XML escapada dentro do wrapper', () => {
    const xmlInterno = '<retDistDFeInt versao="1.01"><cStat>137</cStat><xMotivo>Nenhum documento localizado</xMotivo></retDistDFeInt>';
    const escapado = xmlInterno.replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const resposta = `<?xml version="1.0"?>
      <soap:Envelope xmlns:soap="http://www.w3.org/2003/05/soap-envelope">
        <soap:Body>
          <nfeDistDFeInteresseResponse xmlns="x">
            <nfeDistDFeInteresseResult>${escapado}</nfeDistDFeInteresseResult>
          </nfeDistDFeInteresseResponse>
        </soap:Body>
      </soap:Envelope>`;

    const no = extrairNoXmlOuEscapado(resposta, 'retDistDFeInt');
    expect(no.cStat).toBe('137');
    expect(no.xMotivo).toBe('Nenhum documento localizado');
  });

  it('lança erro quando a chave não existe em nenhum nível', () => {
    const resposta = '<soap:Envelope xmlns:soap="x"><soap:Body><outraCoisa/></soap:Body></soap:Envelope>';
    expect(() => extrairNoXmlOuEscapado(resposta, 'retDistDFeInt')).toThrow(/retDistDFeInt/);
  });
});
