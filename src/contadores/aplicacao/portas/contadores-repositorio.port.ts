import { StatusContador, TipoContador } from '../../dominio/contador';

export interface Contador {
  id: string;
  nome: string;
  cnpjCpf: string;
  email: string;
  telefone: string | null;
  tipo: TipoContador;
  status: StatusContador;
  bloqueado: boolean;
  pagbankAccountId: string | null;
  /** Módulos que o escritório PRÓPRIO do contador (empresa interna_contador) pode usar -- nunca afeta empresa-cliente da carteira. */
  modulosLiberados: string[];
  /** Endereço do escritório -- dado cadastral de verdade usado nas tags EMPRESA_* quando a CONTRATADA de um contrato é a empresa interna_contador deste contador (ver resolverDadosEmpresaParaTags). */
  cep: string | null;
  endereco: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  estado: string | null;
}

export interface DadosNovoContador {
  nome: string;
  cnpjCpf: string;
  email: string;
  telefone: string | null;
}

export interface DadosAtualizacaoContador {
  nome?: string;
  telefone?: string | null;
  email?: string;
  cep?: string | null;
  endereco?: string | null;
  numero?: string | null;
  complemento?: string | null;
  bairro?: string | null;
  cidade?: string | null;
  estado?: string | null;
}

export interface ContadoresRepositorioPort {
  criar(dados: DadosNovoContador): Promise<Contador>;
  buscarPorId(id: string): Promise<Contador | null>;
  /** `cnpj_cpf` não tem unique constraint no banco (ao contrário de `empresas.cnpj`) -- usado pra checar duplicado na correção, na aplicação. */
  buscarPorCnpjCpf(cnpjCpf: string): Promise<Contador | null>;
  listar(): Promise<Contador[]>;
  atualizar(id: string, dados: DadosAtualizacaoContador): Promise<void>;
  /** Correção pontual de CPF/CNPJ já cadastrado errado -- fora de `atualizar()` de propósito (ação sensível, sempre auditada). */
  atualizarCnpjCpf(id: string, cnpjCpf: string): Promise<void>;
  marcarBloqueio(id: string, bloqueado: boolean, motivo: string | null, executadoPorId: string): Promise<void>;
  /** Colado manualmente pelo contador (sem OAuth) -- necessário pra receber a parte dele no split PagBank. */
  atualizarPagbankAccountId(id: string, pagbankAccountId: string): Promise<void>;
  /** Só admin edita -- controla o que o escritório PRÓPRIO do contador pode usar, nunca empresa-cliente. */
  atualizarModulosLiberados(id: string, modulos: string[]): Promise<void>;
  /**
   * Lista em português o que impede excluir este contador -- carteira não vazia, login
   * ativo, qualquer atividade comercial/financeira (própria ou da empresa interna dele).
   * Vazio = seguro excluir. Deliberadamente não é um simples boolean -- o admin precisa
   * saber O QUE resolver antes de tentar de novo.
   */
  verificarImpedimentosExclusao(id: string): Promise<string[]>;
  /** Só chamar depois de `verificarImpedimentosExclusao` devolver vazio -- apaga o contador e a empresa interna dele (se existir), nunca a carteira de clientes (porque aí já teria bloqueado antes). */
  remover(id: string): Promise<void>;
}

export const CONTADORES_REPOSITORIO = Symbol('CONTADORES_REPOSITORIO');
