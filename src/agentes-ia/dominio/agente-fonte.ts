export type TipoFonte = 'url_monitorada' | 'documento' | 'mcp' | 'skill';
export type StatusFonte = 'ativo' | 'pendente_revisao' | 'inativo';

/** Fonte de conhecimento do agente (norma, legislação, jurisprudência, skill, MCP). Toda fonte nova (ou mudança detectada em fonte monitorada) entra como pendente_revisao -- nunca vira ativa sozinha (docs/SEGURANCA.md, nunca autoupdate silencioso em norma contábil). */
export interface AgenteFonte {
  id: string;
  agenteId: string;
  tipo: TipoFonte;
  url: string | null;
  conteudoRef: string | null;
  hashConteudo: string | null;
  ultimaVerificacaoEm: string | null;
  ultimaMudancaDetectadaEm: string | null;
  status: StatusFonte;
  aprovadoPor: string | null;
  aprovadoEm: string | null;
  criadoEm: string;
}

export function validarDadosFonte(tipo: TipoFonte, url: string | null, conteudoRef: string | null): void {
  if (tipo === 'url_monitorada' && !url) throw new Error('Fonte do tipo url_monitorada exige url');
  if (tipo === 'documento' && !conteudoRef) throw new Error('Fonte do tipo documento exige conteudoRef');
}
