import { ProvedorLlmAgenteIa } from './agente-ia-llm-globais-repositorio.port';

export interface ConfiguracaoLlmEmpresaAgenteIa {
  id: string;
  empresaId: string;
  provedorLlm: ProvedorLlmAgenteIa;
  modelo: string | null;
  chaveApiCifrada: string;
  ordem: number;
  ativo: boolean;
  atualizadoPor: string;
  atualizadoEm: string;
}

export interface DadosNovaConfiguracaoLlmEmpresa {
  empresaId: string;
  provedorLlm: ProvedorLlmAgenteIa;
  modelo: string | null;
  chaveApiCifrada: string;
  ordem: number;
  atualizadoPor: string;
}

export interface DadosAtualizacaoConfiguracaoLlmEmpresa {
  modelo?: string | null;
  chaveApiCifrada?: string;
  ordem?: number;
  ativo?: boolean;
  atualizadoPor: string;
}

export interface AgenteIaLlmEmpresaRepositorioPort {
  criar(dados: DadosNovaConfiguracaoLlmEmpresa): Promise<ConfiguracaoLlmEmpresaAgenteIa>;
  listarPorEmpresa(empresaId: string): Promise<ConfiguracaoLlmEmpresaAgenteIa[]>;
  /** Só ativos da empresa, em ordem -- BYOK: existir pelo menos 1 aqui já basta pra nunca debitar crédito da plataforma. */
  listarAtivasPorEmpresa(empresaId: string): Promise<ConfiguracaoLlmEmpresaAgenteIa[]>;
  atualizar(id: string, empresaId: string, dados: DadosAtualizacaoConfiguracaoLlmEmpresa): Promise<ConfiguracaoLlmEmpresaAgenteIa>;
  remover(id: string, empresaId: string): Promise<void>;
}

export const AGENTE_IA_LLM_EMPRESA_REPOSITORIO = Symbol('AGENTE_IA_LLM_EMPRESA_REPOSITORIO');
