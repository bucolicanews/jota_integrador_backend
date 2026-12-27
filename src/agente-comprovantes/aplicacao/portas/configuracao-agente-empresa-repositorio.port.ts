import { ConfiguracaoAgenteEmpresa } from '../../dominio/configuracao-agente-comprovantes';

export interface DadosSalvarConfiguracaoEmpresa {
  empresaId: string;
  contaCaixaBancoPadraoId: string | null;
  ativo: boolean;
  atualizadoPor: string;
}

export interface ConfiguracaoAgenteEmpresaRepositorioPort {
  obterPorEmpresa(empresaId: string): Promise<ConfiguracaoAgenteEmpresa | null>;
  /** Upsert por empresa -- 1 linha por empresa (PK = empresa_id). */
  salvar(dados: DadosSalvarConfiguracaoEmpresa): Promise<ConfiguracaoAgenteEmpresa>;
}

export const CONFIGURACAO_AGENTE_EMPRESA_REPOSITORIO = Symbol('CONFIGURACAO_AGENTE_EMPRESA_REPOSITORIO');
