import { AgenteExecucao, StatusExecucao } from '../../dominio/agente-execucao';

export interface DadosNovaExecucao {
  agenteId: string;
  usuarioSolicitanteId: string;
  contadorId: string;
  empresaId: string;
  recursoAnalisado: string;
  referenciaRecursoId: string | null;
  pergunta: string;
  resposta: string | null;
  fontesUtilizadas: string[];
  dadosMascaradosHash: string | null;
  status: StatusExecucao;
  provedorLlmUsado: string | null;
  modeloLlmUsado: string | null;
  tokensEntrada: number | null;
  tokensSaida: number | null;
  creditosDebitados: number;
  usouChavePropria: boolean;
}

export interface AgenteExecucoesRepositorioPort {
  /** Única operação de escrita -- tabela é imutável (banco bloqueia UPDATE/DELETE), então o registro já nasce no status final. */
  registrar(dados: DadosNovaExecucao): Promise<AgenteExecucao>;
  /** Sempre filtrado por empresaId -- quem chama (controller) já validou posse antes, mas o repositório nunca aceita listar "todas as execuções" sem esse filtro. */
  listarPorEmpresa(empresaId: string, agenteId?: string): Promise<AgenteExecucao[]>;
}

export const AGENTE_EXECUCOES_REPOSITORIO = Symbol('AGENTE_EXECUCOES_REPOSITORIO');
