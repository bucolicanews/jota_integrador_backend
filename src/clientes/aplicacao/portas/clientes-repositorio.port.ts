import { TipoPessoaCliente } from '../../dominio/cliente';

export interface Cliente {
  id: string;
  empresaId: string;
  nome: string;
  razaoSocial: string | null;
  documento: string | null;
  email: string | null;
  telefone: string | null;
  cep: string | null;
  endereco: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  estado: string | null;
  /** 'juridica' é o default (empresa-cliente de verdade, com CNPJ) -- 'fisica' é o tomador PF, sem sócio administrador. */
  tipoPessoa: TipoPessoaCliente;
  /** Representante legal exigido quando tipoPessoa='juridica' (ver validarSocioSePessoaJuridica) -- sempre null quando 'fisica'. */
  socioNome: string | null;
  socioDocumento: string | null;
  ativo: boolean;
  /** Empresa-tenant com a mesma identidade deste cliente (gravado por "Promover a empresa"/"Virar cliente") -- null se nunca virou tenant. */
  empresaVinculadaId: string | null;
}

export interface DadosCliente {
  empresaId: string;
  nome: string;
  razaoSocial?: string | null;
  documento?: string | null;
  email?: string | null;
  telefone?: string | null;
  cep?: string | null;
  endereco?: string | null;
  numero?: string | null;
  complemento?: string | null;
  bairro?: string | null;
  cidade?: string | null;
  estado?: string | null;
  tipoPessoa?: TipoPessoaCliente;
  socioNome?: string | null;
  socioDocumento?: string | null;
  empresaVinculadaId?: string | null;
}

export interface ClientesRepositorioPort {
  criar(dados: DadosCliente): Promise<Cliente>;
  listarPorEmpresa(empresaId: string, apenasAtivos?: boolean): Promise<Cliente[]>;
  obterPorId(id: string): Promise<Cliente | null>;
  /** Dedupe por CPF/CNPJ dentro da empresa -- usado na ingestão automática de nota fiscal, pra não duplicar cliente já cadastrado. */
  buscarPorDocumento(empresaId: string, documento: string): Promise<Cliente | null>;
  atualizar(id: string, dados: Partial<DadosCliente>): Promise<void>;
  marcarAtivo(id: string, ativo: boolean): Promise<void>;
}

export const CLIENTES_REPOSITORIO = Symbol('CLIENTES_REPOSITORIO');
