export interface ConfiguracaoLancamentosEsocial {
  empresaId: string;
  contaDespesaSalarioId: string;
  contaDespesaProLaboreId: string;
  contaDespesaInssId: string;
  contaPassivoInssId: string;
  contaPassivoSalarioAPagarId: string;
  contaPassivoProLaboreAPagarId: string;
  contaDespesaFgtsId: string | null;
  contaPassivoFgtsId: string | null;
}

export interface DadosSalvarConfiguracaoLancamentosEsocial {
  empresaId: string;
  contaDespesaSalarioId: string;
  contaDespesaProLaboreId: string;
  contaDespesaInssId: string;
  contaPassivoInssId: string;
  contaPassivoSalarioAPagarId: string;
  contaPassivoProLaboreAPagarId: string;
  contaDespesaFgtsId: string | null;
  contaPassivoFgtsId: string | null;
  atualizadoPor: string;
}

export type StatusImportacaoEsocial = 'sem_lancamento' | 'com_lancamento';

export interface ArquivoImportacaoEsocial {
  cpfTrab: string;
  codCateg: string;
  classificacao: 'funcionario' | 'pro_labore';
  bruto: number;
  inss: number;
}

export interface ImportacaoEsocial {
  id: string;
  empresaId: string;
  competencia: string;
  status: StatusImportacaoEsocial;
  brutoSalarios: number;
  brutoProLabore: number;
  totalInss: number;
  totalFgts: number;
  quantidadeArquivos: number;
  criadoEm: string;
}

export interface DadosCriarImportacaoEsocial {
  empresaId: string;
  competencia: string;
  status: StatusImportacaoEsocial;
  brutoSalarios: number;
  brutoProLabore: number;
  totalInss: number;
  totalFgts: number;
  criadoPor: string;
  arquivos: ArquivoImportacaoEsocial[];
}

export interface FiltroImportacoesEsocial {
  ano?: number;
  mes?: number;
}

/** Título "Folha -- ..." (Salários/Pró-labore/INSS/FGTS) já gerado por uma importação -- usado
 * só na hora de excluir a importação, pra achar o que precisa ser estornado/cancelado. */
export interface TituloGeradoImportacaoEsocial {
  contaPagarId: string;
  /** null quando o lançamento de origem não foi encontrado (não deveria acontecer -- todo
   * título "Folha" sempre tem lançamento, ver CriarContaPagarUseCase -- mas a exclusão não
   * pode travar por causa disso, só cancela a conta sem estornar nada). */
  lancamentoId: string | null;
}

export interface EsocialRepositorioPort {
  buscarConfiguracaoLancamentos(empresaId: string): Promise<ConfiguracaoLancamentosEsocial | null>;
  salvarConfiguracaoLancamentos(dados: DadosSalvarConfiguracaoLancamentosEsocial): Promise<void>;
  listarImportacoes(empresaId: string, filtro: FiltroImportacoesEsocial): Promise<ImportacaoEsocial[]>;
  buscarImportacaoPorCompetencia(empresaId: string, competencia: string): Promise<ImportacaoEsocial | null>;
  obterImportacaoPorId(id: string): Promise<ImportacaoEsocial | null>;
  criarImportacao(dados: DadosCriarImportacaoEsocial): Promise<ImportacaoEsocial>;
  marcarImportacaoComLancamento(id: string): Promise<void>;
  excluirImportacao(id: string): Promise<void>;
  buscarTitulosGeradosDaCompetencia(empresaId: string, competencia: string): Promise<TituloGeradoImportacaoEsocial[]>;
}

export const ESOCIAL_REPOSITORIO = Symbol('ESOCIAL_REPOSITORIO');
