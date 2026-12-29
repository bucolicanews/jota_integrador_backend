/** Allowlist default-deny de dado que um agente pode ler pra montar contexto do LLM (docs/SEGURANCA.md §4/§5/§9). Toda regra aqui é reforçada de novo pelo trigger impedir_contexto_sensivel() no banco (20261228000001) -- duas camadas independentes, nenhuma depende só da outra. */
export interface AgenteContextoPermitido {
  id: string;
  agenteId: string;
  tabelaPermitida: string;
  colunasPermitidas: string[];
  criadoPor: string;
  criadoEm: string;
}

const PADRAO_IDENTIFICADOR = /^[a-z_]+$/;

// Mais estrita que o trigger do banco de propósito: 'usuarios' está liberado lá (pra não
// travar RLS legítimo de outras features) mas aqui, pra contexto de agente, nome/email de
// pessoa é dado pessoal e fica de fora por padrão -- só entra com decisão explícita nova,
// nunca por esquecimento do admin ao cadastrar.
const TABELAS_PROIBIDAS = new Set([
  'certificados',
  'procuracoes',
  'configuracoes_plataforma',
  'webhook_eventos_processados',
  'logs_auditoria',
  'usuarios',
]);

const PADRAO_COLUNA_SENSIVEL =
  /(senha|chave|secret|token|certificado|cpf|cnpj|cartao|conta_bancaria|pix|stripe|arquivo_ref|consumer_key|consumer_secret)/i;

export function validarContextoPermitido(tabelaPermitida: string, colunasPermitidas: string[]): void {
  if (!PADRAO_IDENTIFICADOR.test(tabelaPermitida)) {
    throw new Error(`Nome de tabela inválido: "${tabelaPermitida}"`);
  }
  if (TABELAS_PROIBIDAS.has(tabelaPermitida)) {
    throw new Error(`Tabela "${tabelaPermitida}" é classificada Crítico/sensível -- nunca pode entrar em contexto de agente`);
  }
  if (colunasPermitidas.length === 0) {
    throw new Error('Informe ao menos uma coluna permitida');
  }
  for (const coluna of colunasPermitidas) {
    if (!PADRAO_IDENTIFICADOR.test(coluna)) {
      throw new Error(`Nome de coluna inválido: "${coluna}"`);
    }
    if (PADRAO_COLUNA_SENSIVEL.test(coluna)) {
      throw new Error(`Coluna "${coluna}" bate padrão de dado sigiloso/pessoal -- nunca pode entrar em contexto de agente`);
    }
  }
  // empresa_id nunca precisa (nem pode) ser pedido explicitamente -- AgenteContextoGuardService
  // sempre filtra por ele, hardcoded, independente do que está cadastrado aqui.
  if (colunasPermitidas.includes('empresa_id') || colunasPermitidas.includes('contador_id')) {
    throw new Error('Não cadastre empresa_id/contador_id em colunas_permitidas -- o filtro de tenant é sempre automático, nunca configurável');
  }
}
