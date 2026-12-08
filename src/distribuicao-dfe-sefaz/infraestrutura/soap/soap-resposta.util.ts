import { XMLParser } from 'fast-xml-parser';

export const parserSoap = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  removeNSPrefix: true,
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: true,
});

/**
 * Busca em profundidade a primeira ocorrência de `nomeChave` em qualquer nível da árvore
 * parseada -- usado pra extrair `retDistDFeInt`/`retEnvEvento` sem precisar acertar de
 * antemão o nome exato dos elementos de wrapper da resposta SOAP (`nfeDistDFeInteresseResult`
 * etc.), que a NT 2014.002 não deixa 100% claro se vêm como XML literal aninhado ou como
 * texto escapado dentro de `nfeDadosMsg` -- ver comentário em distribuicao-dfe-sefaz.client.ts.
 */
export function buscarNoProfundo(no: unknown, nomeChave: string): unknown {
  if (no === null || no === undefined || typeof no !== 'object') return undefined;
  if (Array.isArray(no)) {
    for (const item of no) {
      const achado = buscarNoProfundo(item, nomeChave);
      if (achado !== undefined) return achado;
    }
    return undefined;
  }
  const registro = no as Record<string, unknown>;
  if (nomeChave in registro) return registro[nomeChave];
  for (const valor of Object.values(registro)) {
    const achado = buscarNoProfundo(valor, nomeChave);
    if (achado !== undefined) return achado;
  }
  return undefined;
}

/**
 * Caso escapado: o conteúdo não aparece sob uma chave chamada `nomeChave` (fast-xml-parser
 * só cria chave por nome de tag quando o XML é literal/aninhado) -- em vez disso é o valor
 * de texto de ALGUM outro nó wrapper (`nfeDadosMsg`/`nfeDistDFeInteresseResult`/etc, já
 * decodificado de `&lt;`/`&gt;` pelo próprio parser). Acha esse texto pela presença da tag
 * de abertura dentro da string, não pelo nome da chave que o envolve.
 */
function buscarStringContendoTag(no: unknown, nomeChave: string): string | undefined {
  if (no === null || no === undefined) return undefined;
  if (typeof no === 'string') {
    return no.includes(`<${nomeChave}`) ? no : undefined;
  }
  if (typeof no !== 'object') return undefined;
  if (Array.isArray(no)) {
    for (const item of no) {
      const achado = buscarStringContendoTag(item, nomeChave);
      if (achado !== undefined) return achado;
    }
    return undefined;
  }
  for (const valor of Object.values(no as Record<string, unknown>)) {
    const achado = buscarStringContendoTag(valor, nomeChave);
    if (achado !== undefined) return achado;
  }
  return undefined;
}

/**
 * `nomeChave` pode vir como XML literal já parseado (objeto, acha por `buscarNoProfundo`)
 * OU como string escapada (quando o wrapper carrega o conteúdo como texto em vez de nó
 * XML, acha por `buscarStringContendoTag` e reparseia) -- os dois formatos são vistos em
 * implementações reais de web service .asmx da NF-e, e a NT não resolve a ambiguidade.
 */
export function extrairNoXmlOuEscapado(xmlResposta: string, nomeChave: string): Record<string, unknown> {
  const doc = parserSoap.parse(xmlResposta);
  let no = buscarNoProfundo(doc, nomeChave);

  if (no === undefined) {
    const stringComTag = buscarStringContendoTag(doc, nomeChave);
    if (stringComTag !== undefined) {
      no = buscarNoProfundo(parserSoap.parse(stringComTag), nomeChave);
    }
  }

  if (!no || typeof no !== 'object') {
    throw new Error(`Resposta SOAP sem <${nomeChave}> -- formato inesperado`);
  }
  return no as Record<string, unknown>;
}
