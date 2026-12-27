import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface TecladoInlineTelegram {
  inline_keyboard: Array<Array<{ text: string; callback_data: string }>>;
}

/**
 * Bot ÚNICO da plataforma (token fixo via env, não por tenant -- diferente dos adapters de
 * LLM). Token lido sob demanda (mesmo princípio de R2Service/RESEND_API_KEY): sem
 * TELEGRAM_BOT_TOKEN configurado, o app sobe normal, só quem tentar usar o agente falha.
 */
@Injectable()
export class TelegramBotClient {
  constructor(private readonly config: ConfigService) {}

  private baseUrl(): string {
    const token = this.config.get<string>('TELEGRAM_BOT_TOKEN');
    if (!token) throw new InternalServerErrorException('TELEGRAM_BOT_TOKEN não configurado');
    return `https://api.telegram.org/bot${token}`;
  }

  private fileBaseUrl(): string {
    const token = this.config.get<string>('TELEGRAM_BOT_TOKEN');
    if (!token) throw new InternalServerErrorException('TELEGRAM_BOT_TOKEN não configurado');
    return `https://api.telegram.org/file/bot${token}`;
  }

  async sendMessage(chatId: string, texto: string, replyMarkup?: TecladoInlineTelegram): Promise<number> {
    const resposta = await fetch(`${this.baseUrl()}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text: texto, reply_markup: replyMarkup }),
    });
    const corpo = (await resposta.json()) as { ok: boolean; result?: { message_id: number }; description?: string };
    if (!corpo.ok) throw new InternalServerErrorException(`Telegram sendMessage falhou: ${corpo.description}`);
    return corpo.result!.message_id;
  }

  async editarTeclado(chatId: string, messageId: number, replyMarkup: TecladoInlineTelegram | null): Promise<void> {
    const resposta = await fetch(`${this.baseUrl()}/editMessageReplyMarkup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, message_id: messageId, reply_markup: replyMarkup ?? { inline_keyboard: [] } }),
    });
    const corpo = (await resposta.json()) as { ok: boolean; description?: string };
    if (!corpo.ok) throw new InternalServerErrorException(`Telegram editMessageReplyMarkup falhou: ${corpo.description}`);
  }

  async responderCallback(callbackQueryId: string, texto?: string): Promise<void> {
    await fetch(`${this.baseUrl()}/answerCallbackQuery`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ callback_query_id: callbackQueryId, text: texto }),
    });
  }

  /** Baixa o maior arquivo anexado (document, ou a última/maior foto do array `photo`). */
  async baixarArquivo(fileId: string): Promise<Buffer> {
    const respostaGetFile = await fetch(`${this.baseUrl()}/getFile?file_id=${encodeURIComponent(fileId)}`);
    const corpoGetFile = (await respostaGetFile.json()) as { ok: boolean; result?: { file_path: string }; description?: string };
    if (!corpoGetFile.ok || !corpoGetFile.result) throw new InternalServerErrorException(`Telegram getFile falhou: ${corpoGetFile.description}`);

    const respostaArquivo = await fetch(`${this.fileBaseUrl()}/${corpoGetFile.result.file_path}`);
    if (!respostaArquivo.ok) throw new InternalServerErrorException('Falha ao baixar arquivo do Telegram');
    return Buffer.from(await respostaArquivo.arrayBuffer());
  }
}
