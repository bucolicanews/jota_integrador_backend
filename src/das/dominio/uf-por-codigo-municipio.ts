/**
 * `codigoMunicipio` (IBGE, 7 dígitos) -- os 2 primeiros dígitos são o código IBGE da UF
 * (tabela oficial do IBGE, confirmada contra `dtb_2023/RELATORIO_DTB_BRASIL_MUNICIPIO.ods`).
 * Usado só pra derivar `outraUf` no payload do TRANSDECLARACAO11 (PGDAS-D) a partir do
 * `codigoOutroMunicipio` já capturado -- nunca pede esse dado de novo ao usuário.
 */
const UF_POR_CODIGO_IBGE: Record<string, string> = {
  '11': 'RO',
  '12': 'AC',
  '13': 'AM',
  '14': 'RR',
  '15': 'PA',
  '16': 'AP',
  '17': 'TO',
  '21': 'MA',
  '22': 'PI',
  '23': 'CE',
  '24': 'RN',
  '25': 'PB',
  '26': 'PE',
  '27': 'AL',
  '28': 'SE',
  '29': 'BA',
  '31': 'MG',
  '32': 'ES',
  '33': 'RJ',
  '35': 'SP',
  '41': 'PR',
  '42': 'SC',
  '43': 'RS',
  '50': 'MS',
  '51': 'MT',
  '52': 'GO',
  '53': 'DF',
};

/** Retorna null quando `codigoMunicipio` não tem 7 dígitos ou o prefixo de UF não é reconhecido -- nunca adivinha. */
export function ufPorCodigoMunicipio(codigoMunicipio: string): string | null {
  if (!/^\d{7}$/.test(codigoMunicipio)) return null;
  return UF_POR_CODIGO_IBGE[codigoMunicipio.slice(0, 2)] ?? null;
}
