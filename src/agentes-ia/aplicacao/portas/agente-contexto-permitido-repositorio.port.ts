import { AgenteContextoPermitido } from '../../dominio/agente-contexto-permitido';

export interface AgenteContextoPermitidoRepositorioPort {
  cadastrar(agenteId: string, tabelaPermitida: string, colunasPermitidas: string[], criadoPor: string): Promise<AgenteContextoPermitido>;
  listarPorAgente(agenteId: string): Promise<AgenteContextoPermitido[]>;
  remover(id: string, agenteId: string): Promise<void>;
}

export const AGENTE_CONTEXTO_PERMITIDO_REPOSITORIO = Symbol('AGENTE_CONTEXTO_PERMITIDO_REPOSITORIO');
