import { XMLParser } from 'fast-xml-parser';

/** Mesma config de parser-xml-nfe.ts (notas-fiscais) -- parseTagValue/parseAttributeValue desligados pra nunca destruir zero à esquerda significativo. */
const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: true,
});

export interface ResumoResNfe {
  chaveAcesso: string;
  cnpjEmitente: string;
  nomeEmitente: string;
  dataEmissao: string;
  valorTotal: number;
  /** cSitNFe: 1=autorizada, 2=cancelada, 3=denegada. */
  situacao: string | null;
}

/** resNFe é só o resumo (sem itens/impostos) -- não alimenta notas_fiscais, só decide se manda manifestação. */
export function parseResNfe(xml: string): ResumoResNfe {
  const doc = parser.parse(xml);
  const resNFe = doc?.resNFe;
  if (!resNFe?.chNFe) {
    throw new Error('XML não é um resNFe válido (chNFe ausente)');
  }
  return {
    chaveAcesso: resNFe.chNFe,
    cnpjEmitente: resNFe.CNPJ,
    nomeEmitente: resNFe.xNome,
    dataEmissao: resNFe.dhEmi,
    valorTotal: Number(resNFe.vNF) || 0,
    situacao: resNFe.cSitNFe ?? null,
  };
}
