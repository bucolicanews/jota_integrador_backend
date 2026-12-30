/**
 * Engine de tags {{TAG}} compartilhada entre contratos/ e documentos-societarios/ --
 * função pura, sem estado, sem dependência de nenhum dos dois módulos. Reaproveitar uma
 * função utilitária pura não contradiz a decisão de módulos separados (schema/usecases
 * de negócio continuam independentes).
 *
 * Substituição literal, sem interpretação de expressão -- valores não encontrados em
 * `valores` mantêm a tag original no texto (mais seguro que apagar silenciosamente um
 * campo não preenchido, o usuário vê que faltou preencher algo).
 *
 * Várias passadas (não uma só) -- um BLOCO_<id> pode trazer no próprio conteúdo outras
 * tags (ex: cláusula reutilizável com {{CLIENTE_RAZAO_SOCIAL}} dentro, caso real que
 * motivou o fix), e uma única `.replace()` nunca re-escaneia o texto que ela mesma
 * substituiu. Para quando uma passada não muda mais nada, ou no limite de segurança
 * (bloco referenciando a si mesmo nunca entra em loop infinito).
 */
export function renderizarTags(template: string, valores: Record<string, string>): string {
  let resultado = template;
  let anterior: string;
  let iteracoes = 0;
  const LIMITE_ITERACOES = 5;

  do {
    anterior = resultado;
    resultado = anterior.replace(/\{\{\s*([A-Z0-9_]+)\s*\}\}/g, (correspondencia, nomeTag: string) => {
      const valor = valores[nomeTag];
      return valor !== undefined ? valor : correspondencia;
    });
    iteracoes++;
  } while (resultado !== anterior && iteracoes < LIMITE_ITERACOES);

  return resultado;
}

/** Lista as tags {{TAG}} presentes num template, na ordem em que aparecem, sem duplicatas. */
export function extrairTagsDoTemplate(template: string): string[] {
  const encontradas = new Set<string>();
  const regex = /\{\{\s*([A-Z0-9_]+)\s*\}\}/g;
  let correspondencia: RegExpExecArray | null;
  while ((correspondencia = regex.exec(template)) !== null) {
    encontradas.add(correspondencia[1]);
  }
  return [...encontradas];
}
