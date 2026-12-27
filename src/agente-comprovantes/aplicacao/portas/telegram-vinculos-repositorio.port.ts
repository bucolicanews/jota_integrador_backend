export interface TelegramVinculo {
  id: string;
  empresaId: string;
  chatId: string | null;
  codigoVinculo: string | null;
  codigoExpiraEm: string | null;
  geradoPor: string | null;
  vinculadoEm: string | null;
  criadoEm: string;
}

export interface TelegramVinculosRepositorioPort {
  obterPorEmpresa(empresaId: string): Promise<TelegramVinculo | null>;
  obterPorChatId(chatId: string): Promise<TelegramVinculo | null>;
  /** Gera/substitui o código de uso único da empresa (upsert por empresa_id). `geradoPor` fica gravado pra atribuir ações futuras vindas do callback do bot (sem sessão humana). */
  gerarCodigo(empresaId: string, codigo: string, expiraEm: string, geradoPor: string): Promise<void>;
  /** Consome o código (vincula o chat_id, limpa código/expiração). Lança erro se código não existir ou já tiver expirado. */
  vincularPorCodigo(codigo: string, chatId: string): Promise<TelegramVinculo>;
}

export const TELEGRAM_VINCULOS_REPOSITORIO = Symbol('TELEGRAM_VINCULOS_REPOSITORIO');
