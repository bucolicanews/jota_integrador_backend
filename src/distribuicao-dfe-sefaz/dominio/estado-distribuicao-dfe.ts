/** cStat do retDistDFeInt -- ver fluxo completo em SincronizarDistribuicaoDfeEmpresaUseCase. */
export const C_STAT_DOCUMENTOS_LOCALIZADOS = 138;
export const C_STAT_NENHUM_DOCUMENTO = 137;
export const C_STAT_CONSUMO_INDEVIDO = 656;

/**
 * NSU (Número Sequencial Único) sempre viaja como string de 15 dígitos com zeros à
 * esquerda no XML da SEFAZ -- nunca number (não cabe com segurança em double pra NSUs
 * muito altos, e perder o zero-padding quebra a request). Pura, sem I/O.
 */
export function padNsu(nsu: string | number): string {
  const texto = String(nsu);
  if (!/^\d+$/.test(texto)) {
    throw new Error(`NSU inválido (precisa ser só dígitos): "${texto}"`);
  }
  if (texto.length > 15) {
    throw new Error(`NSU maior que 15 dígitos: "${texto}"`);
  }
  return texto.padStart(15, '0');
}
