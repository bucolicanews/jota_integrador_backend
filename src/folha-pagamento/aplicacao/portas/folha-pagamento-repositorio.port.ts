export type StatusFolhaPagamento = 'rascunho' | 'sem_lancamento' | 'com_lancamento';

export interface FolhaPagamento {
  id: string;
  empresaId: string;
  funcionarioId: string;
  competencia: string; // AAAA-MM-01
  salarioBase: number;
  horasExtrasMinutos: number;
  horasExtrasValor: number;
  faltasDias: number;
  faltasValor: number;
  proventosTotal: number;
  inssEmpregadoValor: number;
  irrfValor: number;
  descontosTotal: number;
  liquido: number;
  fgtsValor: number;
  inssPatronalValor: number;
  ratValor: number;
  terceirosValor: number;
  status: StatusFolhaPagamento;
  detalhesCalculo: Record<string, unknown>;
  contaPagarSalarioId: string | null;
  contaPagarInssId: string | null;
  contaPagarIrrfId: string | null;
  contaPagarFgtsId: string | null;
  contaPagarInssPatronalId: string | null;
  criadoEm: string;
}

export interface DadosNovaFolhaPagamento {
  empresaId: string;
  funcionarioId: string;
  competencia: string;
  salarioBase: number;
  horasExtrasMinutos: number;
  horasExtrasValor: number;
  faltasDias: number;
  faltasValor: number;
  proventosTotal: number;
  inssEmpregadoValor: number;
  irrfValor: number;
  descontosTotal: number;
  liquido: number;
  fgtsValor: number;
  inssPatronalValor: number;
  ratValor: number;
  terceirosValor: number;
  detalhesCalculo: Record<string, unknown>;
  criadoPor: string;
}

export interface IdsContasPagarFolha {
  contaPagarSalarioId?: string | null;
  contaPagarInssId?: string | null;
  contaPagarIrrfId?: string | null;
  contaPagarFgtsId?: string | null;
  contaPagarInssPatronalId?: string | null;
}

/** Item avulso (rubrica) lançado numa folha específica -- snapshot de nome/tipo, ver migration `folha_pagamento_itens`. */
export interface ItemFolhaPagamento {
  id: string;
  folhaPagamentoId: string;
  rubricaId: string;
  nomeRubrica: string;
  tipo: 'provento' | 'desconto';
  valor: number;
  contaPagarId: string | null;
}

export interface DadosItemFolhaPagamento {
  rubricaId: string;
  nomeRubrica: string;
  tipo: 'provento' | 'desconto';
  valor: number;
}

export interface FolhaPagamentoRepositorioPort {
  /** Upsert por `(funcionarioId, competencia)` -- recalcular substitui o rascunho anterior, nunca duplica. Rejeita se status já for diferente de 'rascunho' (fechada não pode ser recalculada por cima -- ver caso de uso). */
  salvarRascunho(dados: DadosNovaFolhaPagamento): Promise<FolhaPagamento>;
  buscarPorId(id: string, empresaId: string): Promise<FolhaPagamento | null>;
  buscarPorFuncionarioCompetencia(funcionarioId: string, competencia: string): Promise<FolhaPagamento | null>;
  listarPorEmpresaCompetencia(empresaId: string, competencia: string): Promise<FolhaPagamento[]>;
  marcarStatus(id: string, status: StatusFolhaPagamento): Promise<void>;
  gravarContasPagarIds(id: string, ids: IdsContasPagarFolha): Promise<void>;
  /** Delete+insert -- mesma idempotência de `salvarRascunho` pro cabeçalho: recalcular substitui os itens anteriores por completo. */
  salvarItens(folhaPagamentoId: string, itens: DadosItemFolhaPagamento[]): Promise<void>;
  listarItens(folhaPagamentoId: string): Promise<ItemFolhaPagamento[]>;
  gravarContaPagarItem(itemId: string, contaPagarId: string): Promise<void>;
}

export const FOLHA_PAGAMENTO_REPOSITORIO = Symbol('FOLHA_PAGAMENTO_REPOSITORIO');
