/**
 * Preço de serviços configuráveis em runtime pelo SUPER_ADMIN (tabela precos_servicos) --
 * diferente de CUSTO_POR_OPERACAO (catálogo fixo em código pros serviços SERPRO existentes).
 * `servicoCodigo` é texto livre validado contra o catálogo conhecido só na camada de
 * aplicação (ver ServicoComPrecoConfiguravel), não enum de banco -- permite adicionar
 * serviço configurável novo sem migration.
 */
export interface PrecoServico {
  id: string;
  servicoCodigo: string;
  quantidadeCreditos: number;
  ativo: boolean;
  atualizadoPor: string | null;
  atualizadoEm: string;
}

export const SERVICOS_COM_PRECO_CONFIGURAVEL = ['EMISSAO_NFSE'] as const;
export type ServicoComPrecoConfiguravel = (typeof SERVICOS_COM_PRECO_CONFIGURAVEL)[number];
