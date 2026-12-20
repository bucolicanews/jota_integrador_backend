export interface MovimentoCreditoContador {
  id: string;
  contadorId: string;
  tipoOperacao: string;
  quantidade: number; // assinado: negativo = débito, positivo = crédito
  saldoAntes: number;
  saldoDepois: number;
  motivo: string | null;
  criadoEm: string;
}

export interface CreditosContadorRepositorioPort {
  obterSaldo(contadorId: string): Promise<number>;
  listarMovimentos(contadorId: string): Promise<MovimentoCreditoContador[]>;
  /** Atômico via função Postgres (creditar_creditos_contador) -- nunca implementar isso como UPDATE+INSERT separados. */
  creditar(contadorId: string, quantidade: number, motivo: string): Promise<number>;
  /** Atômico via função Postgres (debitar_creditos_contador). Lança SaldoInsuficienteError (de creditos/) se saldo insuficiente. */
  debitar(contadorId: string, quantidade: number, motivo: string): Promise<number>;
}

export const CREDITOS_CONTADOR_REPOSITORIO = Symbol('CREDITOS_CONTADOR_REPOSITORIO');
