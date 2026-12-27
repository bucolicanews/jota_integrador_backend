import { ConfiguracaoLlmEmpresa, ProvedorLlm } from '../../dominio/configuracao-agente-comprovantes';

export interface DadosCriarConfiguracaoLlm {
  empresaId: string;
  provedorLlm: ProvedorLlm;
  modelo: string | null;
  chaveApiCifrada: string;
  atualizadoPor: string;
}

export interface DadosAtualizarConfiguracaoLlm {
  provedorLlm?: ProvedorLlm;
  modelo?: string | null;
  chaveApiCifrada?: string;
  ativo?: boolean;
  atualizadoPor: string;
}

export interface ItemReordenacao {
  id: string;
  ordem: number;
}

export interface ConfiguracoesLlmRepositorioPort {
  /** Cadeia inteira (ativos e inativos), ordenada -- tela de configuração mostra todos; o pipeline de extração filtra `ativo` em memória. */
  listarPorEmpresa(empresaId: string): Promise<ConfiguracaoLlmEmpresa[]>;
  obterPorId(id: string, empresaId: string): Promise<ConfiguracaoLlmEmpresa | null>;
  /** Cria no fim da cadeia -- `ordem` = maior ordem existente + 1 (1 se for a primeira). */
  criar(dados: DadosCriarConfiguracaoLlm): Promise<ConfiguracaoLlmEmpresa>;
  atualizar(id: string, empresaId: string, dados: DadosAtualizarConfiguracaoLlm): Promise<ConfiguracaoLlmEmpresa>;
  remover(id: string, empresaId: string): Promise<void>;
  /** Atualiza a `ordem` de várias linhas numa chamada só -- usado pelos botões ↑/↓ da tela (troca a ordem de duas linhas). */
  reordenar(empresaId: string, itens: ItemReordenacao[]): Promise<void>;
}

export const CONFIGURACOES_LLM_REPOSITORIO = Symbol('CONFIGURACOES_LLM_REPOSITORIO');
