export type StatusComprovante = 'recebido' | 'processando' | 'aguardando_confirmacao' | 'confirmado' | 'rejeitado' | 'erro';
export type CanalComprovante = 'telegram' | 'upload';

export const STATUS_COMPROVANTE: StatusComprovante[] = ['recebido', 'processando', 'aguardando_confirmacao', 'confirmado', 'rejeitado', 'erro'];

export interface ComprovanteRecebido {
  id: string;
  empresaId: string;
  canal: CanalComprovante;
  telegramChatId: string | null;
  telegramMessageId: string | null;
  enviadoPor: string | null;
  arquivoR2Key: string;
  arquivoMime: string;
  status: StatusComprovante;
  valorExtraido: number | null;
  dataExtraida: string | null;
  categoriaSugerida: string | null;
  categoriaMapeada: boolean;
  confiancaExtracao: number | null;
  contaDebitoId: string | null;
  contaCreditoId: string | null;
  descricaoSugerida: string | null;
  lancamentoId: string | null;
  erroMensagem: string | null;
  confirmadoPor: string | null;
  confirmadoEm: string | null;
  criadoEm: string;
  atualizadoEm: string;
}
