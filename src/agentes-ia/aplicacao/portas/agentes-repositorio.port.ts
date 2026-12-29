import { Agente, StatusAgente } from '../../dominio/agente';

export interface DadosNovoAgente {
  nome: string;
  slug: string;
  descricao: string;
  dominio: string;
  modeloLlm: string;
  systemPromptBase: string;
  criadoPor: string;
}

export interface DadosAtualizacaoAgente {
  nome?: string;
  descricao?: string;
  dominio?: string;
  modeloLlm?: string;
  systemPromptBase?: string;
  status?: StatusAgente;
}

export interface AgentesRepositorioPort {
  criar(dados: DadosNovoAgente): Promise<Agente>;
  buscarPorId(id: string): Promise<Agente | null>;
  listar(somenteAtivos: boolean): Promise<Agente[]>;
  atualizar(id: string, dados: DadosAtualizacaoAgente): Promise<Agente>;
}

export const AGENTES_REPOSITORIO = Symbol('AGENTES_REPOSITORIO');
