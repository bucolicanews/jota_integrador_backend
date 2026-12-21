import { GrupoContaContabil } from '../../dominio/plano-conta';

export type TipoCaixaBanco = 'caixa' | 'banco' | 'outra';

export interface PlanoConta {
  id: string;
  empresaId: string;
  codigo: string;
  nome: string;
  grupo: GrupoContaContabil;
  sintetica: boolean;
  contaPaiId: string | null;
  contaCaixaBanco: boolean;
  /** Só preenchido quando contaCaixaBanco=true -- null em qualquer outra conta. */
  tipoCaixaBanco: TipoCaixaBanco | null;
  contaAReceber: boolean;
  contaAPagar: boolean;
  /** Entra na soma de "folha de pagamento" do Fator R (CalcularFatorRUseCase) -- na criação manual (CriarContaContabilUseCase) só via atualizar() depois; na semeadura em lote (importarLote) já vem marcado de cara, ver LinhaImportacaoPlanoConta. */
  contaFolhaPagamento: boolean;
  ativa: boolean;
}

export interface DadosNovaContaContabil {
  empresaId: string;
  codigo: string;
  nome: string;
  grupo: GrupoContaContabil;
  sintetica: boolean;
  contaPaiId: string | null;
  contaCaixaBanco: boolean;
  tipoCaixaBanco?: TipoCaixaBanco | null;
  contaAReceber: boolean;
  contaAPagar: boolean;
  contaFolhaPagamento: boolean;
}

export interface DadosAtualizacaoContaContabil {
  nome?: string;
  sintetica?: boolean;
  contaCaixaBanco?: boolean;
  tipoCaixaBanco?: TipoCaixaBanco | null;
  contaAReceber?: boolean;
  contaAPagar?: boolean;
  contaFolhaPagamento?: boolean;
}

export interface LinhaImportacaoPlanoConta {
  codigo: string;
  nome: string;
  grupo: GrupoContaContabil;
  sintetica: boolean;
  codigoPai: string | null;
  contaCaixaBanco: boolean;
  tipoCaixaBanco: TipoCaixaBanco | null;
  contaAReceber: boolean;
  contaAPagar: boolean;
  contaFolhaPagamento: boolean;
}

export interface ResultadoImportacaoPlanoContas {
  criadas: number;
  atualizadas: number;
  desativadas: number;
}

export interface PlanoContasRepositorioPort {
  criar(dados: DadosNovaContaContabil): Promise<PlanoConta>;
  buscarPorId(id: string): Promise<PlanoConta | null>;
  listarPorEmpresa(empresaId: string): Promise<PlanoConta[]>;
  atualizar(id: string, dados: DadosAtualizacaoContaContabil): Promise<void>;
  marcarAtiva(id: string, ativa: boolean): Promise<void>;
  /**
   * Upsert por (empresa_id, codigo) + desativa (nunca apaga) contas que não vieram no
   * lote -- `plano_contas` tem RLS `delete using (false)` de propósito (ver migration
   * 20260909000005): histórico de lançamentos aponta pra conta_id e não pode virar
   * referência quebrada.
   */
  importarLote(empresaId: string, linhas: LinhaImportacaoPlanoConta[]): Promise<ResultadoImportacaoPlanoContas>;
}

export const PLANO_CONTAS_REPOSITORIO = Symbol('PLANO_CONTAS_REPOSITORIO');
