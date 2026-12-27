import { CanalComprovante, ComprovanteRecebido, StatusComprovante } from '../../dominio/comprovante-recebido';

export interface DadosCriarComprovante {
  empresaId: string;
  canal: CanalComprovante;
  telegramChatId?: string;
  telegramMessageId?: string;
  enviadoPor?: string;
  arquivoR2Key: string;
  arquivoMime: string;
}

export interface DadosExtracaoComprovante {
  valorExtraido: number;
  dataExtraida: string;
  categoriaSugerida: string;
  categoriaMapeada: boolean;
  confiancaExtracao: number;
  /** null quando nem o fallback "despesas_a_classificar" existe -- fica pendente até alguém escolher a conta manualmente (reclassificar) antes de confirmar. */
  contaDebitoId: string | null;
  contaCreditoId: string;
  descricaoSugerida: string;
}

export interface ComprovantesRepositorioPort {
  criar(dados: DadosCriarComprovante): Promise<ComprovanteRecebido>;
  obterPorId(id: string): Promise<ComprovanteRecebido | null>;
  /** Todos os status de uma vez -- abas/filtro ficam no frontend, volume por empresa é baixo. */
  listarPorEmpresa(empresaId: string): Promise<ComprovanteRecebido[]>;
  marcarProcessando(id: string): Promise<void>;
  marcarAguardandoConfirmacao(id: string, dados: DadosExtracaoComprovante): Promise<void>;
  marcarErro(id: string, mensagem: string): Promise<void>;
  marcarConfirmado(id: string, lancamentoId: string, confirmadoPor: string): Promise<void>;
  marcarRejeitado(id: string, confirmadoPor: string): Promise<void>;
  /** Troca a categoria/conta sugerida antes de confirmar -- só válido em status aguardando_confirmacao. */
  reclassificar(id: string, contaDebitoId: string, categoriaSugerida: string): Promise<void>;
}

export const COMPROVANTES_REPOSITORIO = Symbol('COMPROVANTES_REPOSITORIO');

export const TRANSICOES_VALIDAS: Record<StatusComprovante, StatusComprovante[]> = {
  recebido: ['processando', 'erro'],
  processando: ['aguardando_confirmacao', 'erro'],
  aguardando_confirmacao: ['confirmado', 'rejeitado'],
  confirmado: [],
  rejeitado: [],
  erro: [],
};
