import { Cfop, ConfiguracaoLancamentoCfop } from '../../dominio/cfop';

export interface DadosSalvarConfiguracaoLancamentoCfop {
  empresaId: string;
  cfop: string;
  contaDebitoId: string;
  atualizadoPor: string;
}

export interface CfopsRepositorioPort {
  /** Catálogo nacional completo (só entrada nesta rodada). */
  listarCatalogo(): Promise<Cfop[]>;
  buscarNoCatalogo(cfop: string): Promise<Cfop | null>;
  listarConfiguracoesPorEmpresa(empresaId: string): Promise<ConfiguracaoLancamentoCfop[]>;
  buscarConfiguracao(empresaId: string, cfop: string): Promise<ConfiguracaoLancamentoCfop | null>;
  /** Upsert por (empresaId, cfop) -- chave composta, ver migration 20261130000003. */
  salvarConfiguracao(dados: DadosSalvarConfiguracaoLancamentoCfop): Promise<void>;
}

export const CFOPS_REPOSITORIO = Symbol('CFOPS_REPOSITORIO');
