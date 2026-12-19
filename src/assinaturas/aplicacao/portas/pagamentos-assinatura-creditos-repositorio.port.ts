export type StatusPagamentoAssinaturaCredito = 'pendente' | 'pago' | 'falhou';

export interface PagamentoAssinaturaCredito {
  id: string;
  contadorId: string;
  empresaId: string;
  planoId: string;
  planoRevendaId: string;
  valorTotal: number;
  platformAmount: number;
  sellerAmount: number;
  /** null = "cliente paga depois" ainda sem método escolhido (intenção, sem ordem PagBank ainda). */
  metodo: 'pix' | 'cartao' | null;
  pagbankOrderId: string | null;
  pixCode: string | null;
  pixQrUrl: string | null;
  status: StatusPagamentoAssinaturaCredito;
  criadoEm: string;
}

export interface DadosNovoPagamentoAssinaturaCredito {
  contadorId: string;
  empresaId: string;
  planoId: string;
  planoRevendaId: string;
  valorTotal: number;
  platformAmount: number;
  sellerAmount: number;
  metodo: 'pix' | 'cartao' | null;
}

export interface PagamentosAssinaturaCreditosRepositorioPort {
  criar(dados: DadosNovoPagamentoAssinaturaCredito): Promise<PagamentoAssinaturaCredito>;
  /** Evita 2 ordens PagBank concorrentes pra mesma empresa (mesma regra do índice único do banco). */
  obterPendentePorEmpresa(empresaId: string): Promise<PagamentoAssinaturaCredito | null>;
  /** Histórico completo (pendente/pago/falhou) -- tela de "pagamentos" pro contador acompanhar/revogar/verificar. */
  listarPorEmpresa(empresaId: string): Promise<PagamentoAssinaturaCredito[]>;
  buscarPorId(id: string): Promise<PagamentoAssinaturaCredito | null>;
  obterPorPagbankOrderId(pagbankOrderId: string): Promise<PagamentoAssinaturaCredito | null>;
  definirDadosPix(id: string, dados: { pagbankOrderId: string; pixCode: string | null; pixQrUrl: string | null }): Promise<void>;
  /** Preenche o método só no momento em que a ordem PagBank é criada de verdade -- nunca antes (ver EscolherMetodoPagamentoAssinaturaUseCase). */
  definirMetodo(id: string, metodo: 'pix' | 'cartao'): Promise<void>;
  marcarPago(id: string, pagbankChargeId: string | null): Promise<void>;
  marcarFalhou(id: string): Promise<void>;
}

export const PAGAMENTOS_ASSINATURA_CREDITOS_REPOSITORIO = Symbol('PAGAMENTOS_ASSINATURA_CREDITOS_REPOSITORIO');
