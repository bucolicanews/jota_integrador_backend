/** Prompt + schema compartilhados pelos 4 adapters -- mesmo contrato de saída não importa o provedor configurado pela empresa. */
export const PROMPT_EXTRACAO_COMPROVANTE =
  'Você está analisando um comprovante de pagamento (recibo, nota, print de transferência/PIX, boleto pago). ' +
  'Extraia: o valor pago (número, sem símbolo de moeda), a data do pagamento (formato YYYY-MM-DD), uma categoria de despesa curta ' +
  'sugerida (ex: "aluguel", "fornecedor", "combustível", "alimentação", "material de escritório", "serviço terceirizado", "imposto"), ' +
  'uma descrição curta (ex: nome do beneficiário/estabelecimento + o que foi pago), e sua confiança (0 a 1) nessa extração. ' +
  'Se não conseguir identificar um valor ou data com segurança, use confiança baixa (abaixo de 0.5) em vez de inventar um número.';

/** JSON Schema plano (compatível com OpenAI/Grok response_format e Anthropic jsonSchemaOutputFormat). */
export const JSON_SCHEMA_EXTRACAO_COMPROVANTE = {
  type: 'object',
  properties: {
    valor: { type: 'number', description: 'Valor pago, só número (ex: 150.90)' },
    data: { type: 'string', description: 'Data do pagamento, formato YYYY-MM-DD' },
    categoriaSugerida: { type: 'string', description: 'Categoria curta de despesa' },
    descricaoSugerida: { type: 'string', description: 'Descrição curta (beneficiário + motivo)' },
    confianca: { type: 'number', description: 'Confiança da extração, de 0 a 1' },
  },
  required: ['valor', 'data', 'categoriaSugerida', 'descricaoSugerida', 'confianca'],
  additionalProperties: false,
} as const;
