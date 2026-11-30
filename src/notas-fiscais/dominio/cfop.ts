export type TipoOperacaoCfop = 'entrada_estadual' | 'entrada_interestadual' | 'entrada_exterior';

/** Catálogo nacional -- igual pra todas as empresas, nunca editado pelo usuário final. */
export interface Cfop {
  codigo: string;
  descricao: string;
  tipoOperacao: TipoOperacaoCfop;
  ativo: boolean;
}

/** Conta de débito (despesa/custo/ativo) que a empresa usa pra um CFOP de compra específico. */
export interface ConfiguracaoLancamentoCfop {
  empresaId: string;
  cfop: string;
  contaDebitoId: string;
}
