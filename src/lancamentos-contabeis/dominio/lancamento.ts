export type OrigemLancamento =
  | 'manual'
  | 'contas_a_pagar'
  | 'contas_a_receber'
  | 'contrato'
  | 'conciliacao_bancaria'
  | 'das'
  | 'notas_fiscais'
  | 'esocial'
  | 'estorno'
  | 'comprovante_telegram';

export const ORIGENS_LANCAMENTO: OrigemLancamento[] = [
  'manual',
  'contas_a_pagar',
  'contas_a_receber',
  'contrato',
  'conciliacao_bancaria',
  'das',
  'notas_fiscais',
  'esocial',
  'estorno',
  'comprovante_telegram',
];

export type TipoPartida = 'debito' | 'credito';
export const TIPOS_PARTIDA: TipoPartida[] = ['debito', 'credito'];
