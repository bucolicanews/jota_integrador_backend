import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { TelegramSecretTokenGuard } from '../infraestrutura/auth/telegram-secret-token.guard';
import { ProcessarMensagemTelegramUseCase } from '../aplicacao/casos-de-uso/processar-mensagem-telegram.usecase';

/** Único endpoint chamado pelo Telegram -- sem SupabaseAuthGuard (não há sessão humana), só TelegramSecretTokenGuard. */
@Controller('telegram')
@UseGuards(TelegramSecretTokenGuard)
export class TelegramWebhookController {
  constructor(private readonly processarMensagem: ProcessarMensagemTelegramUseCase) {}

  @Post('webhook')
  @HttpCode(200)
  async webhook(@Body() update: unknown): Promise<{ ok: true }> {
    // Telegram só precisa de 200 rápido -- processamento roda inline aqui mesmo (sem fila
    // por enquanto, decisão adiada igual Fase 1); erro interno nunca propaga 500 pro
    // Telegram (ele reenvia o update em loop se achar que falhou).
    try {
      await this.processarMensagem.executar(update as never);
    } catch {
      // engolido de propósito -- próxima mensagem do usuário tenta de novo, não tem retry automático útil aqui.
    }
    return { ok: true };
  }
}
