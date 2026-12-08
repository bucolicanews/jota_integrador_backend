import { XMLParser } from 'fast-xml-parser';

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: true,
});

export interface ResumoEventoNfe {
  chaveAcesso: string;
  /** tpEvento cru (110111 cancelamento, 110110 carta de correção, 210210 ciência, etc). */
  tipoEvento: string;
  numeroSequencial: number;
  dataEvento: string | null;
  protocolo: string | null;
}

/**
 * Aceita tanto `resEvento` (resumo solto, retornado pra evento de terceiro -- ex. ciência
 * de outra empresa na mesma chave) quanto `procEventoNFe` (evento completo + protocolo,
 * é o formato normal pra eventos da própria NFe já capturada, ex. cancelamento/CCe).
 */
export function parseEventoNfe(xml: string): ResumoEventoNfe {
  const doc = parser.parse(xml);

  const resEvento = doc?.resEvento;
  if (resEvento?.chNFe) {
    return {
      chaveAcesso: resEvento.chNFe,
      tipoEvento: resEvento.tpEvento,
      numeroSequencial: Number(resEvento.nSeqEvento) || 1,
      dataEvento: resEvento.dhEvento ?? null,
      protocolo: resEvento.nProt ?? null,
    };
  }

  const infEvento = doc?.procEventoNFe?.evento?.infEvento;
  if (infEvento?.chNFe) {
    const protocoloRetorno = doc?.procEventoNFe?.retEvento?.infEvento?.nProt ?? null;
    return {
      chaveAcesso: infEvento.chNFe,
      tipoEvento: infEvento.tpEvento,
      numeroSequencial: Number(infEvento.nSeqEvento) || 1,
      dataEvento: infEvento.dhEvento ?? null,
      protocolo: protocoloRetorno,
    };
  }

  throw new Error('XML não é um resEvento/procEventoNFe válido (chNFe ausente)');
}
