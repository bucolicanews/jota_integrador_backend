import { AgenteFonte, StatusFonte, TipoFonte } from '../../dominio/agente-fonte';

export interface DadosNovaFonte {
  agenteId: string;
  tipo: TipoFonte;
  url: string | null;
  conteudoRef: string | null;
}

export interface AgenteFontesRepositorioPort {
  criar(dados: DadosNovaFonte): Promise<AgenteFonte>;
  buscarPorId(id: string): Promise<AgenteFonte | null>;
  listarPorAgente(agenteId: string): Promise<AgenteFonte[]>;
  /** Só fontes com status='ativo' -- usadas de fato na montagem de contexto do LLM. */
  listarAtivasPorAgente(agenteId: string): Promise<AgenteFonte[]>;
  aprovar(id: string, aprovadoPor: string): Promise<AgenteFonte>;
  atualizarStatus(id: string, status: StatusFonte): Promise<AgenteFonte>;
  registrarVerificacao(id: string, hashConteudo: string, mudancaDetectada: boolean): Promise<AgenteFonte>;
}

export const AGENTE_FONTES_REPOSITORIO = Symbol('AGENTE_FONTES_REPOSITORIO');
