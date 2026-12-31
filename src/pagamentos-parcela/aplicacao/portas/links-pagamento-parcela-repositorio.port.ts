import { StatusLinkPagamento } from '../../dominio/link-pagamento-parcela';

export interface LinkPagamentoParcela {
  id: string;
  parcelaId: string;
  empresaId: string;
  clienteId: string | null;
  valor: number;
  comissaoPct: number;
  comissaoValor: number;
  /** Null até o cliente escolher na página pública de pagamento (ver EfetivarPagamentoLinkPublicoUseCase). */
  metodo: 'pix' | 'cartao' | null;
  /** Opaco, usado na URL pública (/pagar/:token) -- nunca expor o id (uuid) do link. */
  tokenPagamento: string;
  pagbankOrderId: string | null;
  pagbankChargeId: string | null;
  pixCode: string | null;
  pixQrUrl: string | null;
  recebimentoId: string | null;
  status: StatusLinkPagamento;
  criadoPor: string;
  criadoEm: string;
  pagoEm: string | null;
}

/** metodo não entra mais aqui -- link nasce sem método escolhido, cliente decide na página pública. */
export interface DadosNovoLinkPagamento {
  parcelaId: string;
  empresaId: string;
  clienteId: string | null;
  valor: number;
  criadoPor: string;
}

export interface DadosConfirmacaoPagamento {
  status: StatusLinkPagamento;
  pagbankChargeId: string | null;
  recebimentoId: string | null;
  pagoEm: string | null;
}

export interface LinksPagamentoParcelaRepositorioPort {
  /** comissaoPct/comissaoValor vêm computados pelo trigger do banco (definir_comissao_link_pagamento_parcela) -- nunca calculados aqui. tokenPagamento vem do default da coluna. */
  criar(dados: DadosNovoLinkPagamento): Promise<LinkPagamentoParcela>;
  buscarPorId(id: string): Promise<LinkPagamentoParcela | null>;
  /** Usado pela página pública de pagamento (/pagar/:token) -- nunca busca por id (uuid) ali. */
  buscarPorToken(token: string): Promise<LinkPagamentoParcela | null>;
  buscarPorPagbankOrderId(pagbankOrderId: string): Promise<LinkPagamentoParcela | null>;
  listarPorParcela(parcelaId: string): Promise<LinkPagamentoParcela[]>;
  /** Setado quando o cliente efetiva o pagamento na página pública (escolhe método, ordem PagBank é criada ali, não na criação do link). */
  definirMetodoEDadosPix(
    id: string,
    dados: { metodo: 'pix' | 'cartao'; pagbankOrderId: string; pixCode: string | null; pixQrUrl: string | null },
  ): Promise<void>;
  /** Só chamado pelo webhook -- trigger `protege_campos_link_pagamento_parcela` no banco bloqueia isso vindo de contador/empresa comum. */
  confirmarPagamento(id: string, dados: DadosConfirmacaoPagamento): Promise<void>;
  marcarFalhou(id: string): Promise<void>;
}

export const LINKS_PAGAMENTO_PARCELA_REPOSITORIO = Symbol('LINKS_PAGAMENTO_PARCELA_REPOSITORIO');
