/** Campos da ficha completa (escala/eSocial/endereço) -- cadastro apenas, nenhum código validado contra catálogo oficial ainda (mesma cautela de categoriaEsocial). */
export interface FichaCompletaFuncionario {
  cargaHorariaSemanal: number | null;
  tipoEscala: string | null;
  diasFolgaFixos: string[] | null;
  cbo: string | null;
  grauInstrucao: string | null;
  nacionalidade: string | null;
  racaCor: string | null;
  ctpsNumero: string | null;
  ctpsSerie: string | null;
  ctpsUf: string | null;
  tipoAdmissao: string | null;
  enderecoCep: string | null;
  enderecoLogradouro: string | null;
  enderecoNumero: string | null;
  enderecoComplemento: string | null;
  enderecoBairro: string | null;
  enderecoMunicipioCodigoIbge: string | null;
  enderecoUf: string | null;
}

export interface Funcionario extends FichaCompletaFuncionario {
  id: string;
  empresaId: string;
  usuarioId: string | null;
  nome: string;
  cpf: string;
  pis: string | null;
  cargo: string | null;
  categoriaEsocial: string | null;
  salarioBase: number;
  qtdeDependentes: number;
  dataAdmissao: string;
  dataDemissao: string | null;
  ativo: boolean;
  criadoEm: string;
}

export interface DadosNovoFuncionario extends Partial<FichaCompletaFuncionario> {
  empresaId: string;
  usuarioId: string | null;
  nome: string;
  cpf: string;
  pis: string | null;
  cargo: string | null;
  categoriaEsocial: string | null;
  salarioBase: number;
  qtdeDependentes: number;
  dataAdmissao: string;
  criadoPor: string;
}

export interface DadosAtualizarFuncionario extends Partial<FichaCompletaFuncionario> {
  nome?: string;
  cargo?: string | null;
  categoriaEsocial?: string | null;
  salarioBase?: number;
  qtdeDependentes?: number;
  dataDemissao?: string | null;
  usuarioId?: string | null;
}

export interface FuncionariosRepositorioPort {
  criar(dados: DadosNovoFuncionario): Promise<Funcionario>;
  buscarPorId(id: string, empresaId: string): Promise<Funcionario | null>;
  /** Usado pelo fallback de escala/carga horária em ponto_configuracao_funcionario -- não escopado por empresaId pois usuarioId já é globalmente único em funcionarios. */
  buscarPorUsuarioId(usuarioId: string): Promise<Funcionario | null>;
  listarPorEmpresa(empresaId: string, somenteAtivos?: boolean): Promise<Funcionario[]>;
  atualizar(id: string, dados: DadosAtualizarFuncionario): Promise<void>;
  /** Nunca hard delete -- ver RLS (`funcionarios_delete` sempre `false`). */
  marcarAtivo(id: string, ativo: boolean): Promise<void>;
}

export const FUNCIONARIOS_REPOSITORIO = Symbol('FUNCIONARIOS_REPOSITORIO');
