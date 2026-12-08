import { gunzipSync } from 'zlib';

export type SchemaDocZip = 'resNFe' | 'procNFe' | 'resEvento' | 'procEventoNFe' | 'desconhecido';

/** Cada <docZip> do retDistDFeInt vem Base64 -> GZip -> XML. Pura, sem I/O. */
export function decodificarDocZip(conteudoBase64: string): string {
  let comprimido: Buffer;
  try {
    comprimido = Buffer.from(conteudoBase64, 'base64');
  } catch (erro) {
    throw new Error(`docZip com base64 inválido: ${(erro as Error).message}`, { cause: erro });
  }
  try {
    return gunzipSync(comprimido).toString('utf8');
  } catch (erro) {
    throw new Error(`docZip com gzip corrompido: ${(erro as Error).message}`, { cause: erro });
  }
}

/** Atributo `schema` de cada <docZip> (ex. "resNFe_v1.01.xsd", "procNFe_v4.00.xsd") -- só o prefixo antes da versão importa pro roteamento em ProcessarDocZipUseCase. */
export function classificarSchema(schema: string): SchemaDocZip {
  if (schema.startsWith('resNFe')) return 'resNFe';
  if (schema.startsWith('procNFe')) return 'procNFe';
  if (schema.startsWith('resEvento')) return 'resEvento';
  if (schema.startsWith('procEventoNFe')) return 'procEventoNFe';
  return 'desconhecido';
}
