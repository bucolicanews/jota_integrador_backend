import { ConfiguracaoAgenteComprovantes, ProvedorLlm } from '../../dominio/configuracao-agente-comprovantes';

export interface DadosSalvarConfiguracao {
  empresaId: string;
  provedorLlm: ProvedorLlm;
  chaveApiCifrada: string;
  contaCaixaBancoPadraoId: string | null;
  ativo: boolean;
  atualizadoPor: string;
}

export interface ConfiguracaoAgenteComprovantesRepositorioPort {
  obterPorEmpresa(empresaId: string): Promise<ConfiguracaoAgenteComprovantes | null>;
  /** Upsert por empresa -- 1 configuração por empresa (PK = empresa_id). */
  salvar(dados: DadosSalvarConfiguracao): Promise<ConfiguracaoAgenteComprovantes>;
}

export const CONFIGURACAO_AGENTE_COMPROVANTES_REPOSITORIO = Symbol('CONFIGURACAO_AGENTE_COMPROVANTES_REPOSITORIO');
