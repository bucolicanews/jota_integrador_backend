import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'node:crypto';
import { Request } from 'express';

/**
 * Único guard do webhook do Telegram -- não há sessão humana (SupabaseAuthGuard não se
 * aplica). Telegram manda esse header de volta exatamente como configurado no `setWebhook`
 * (secret_token) -- mesmo princípio de comparação timing-safe do Auth Hook do Supabase
 * (`verificador-assinatura-webhook.ts`).
 */
@Injectable()
export class TelegramSecretTokenGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const requisicao = context.switchToHttp().getRequest<Request>();
    const recebido = requisicao.headers['x-telegram-bot-api-secret-token'];
    const esperado = this.config.getOrThrow<string>('TELEGRAM_WEBHOOK_SECRET_TOKEN');

    if (typeof recebido !== 'string') throw new UnauthorizedException('Secret token do Telegram ausente');

    const bufRecebido = Buffer.from(recebido);
    const bufEsperado = Buffer.from(esperado);
    if (bufRecebido.length !== bufEsperado.length || !timingSafeEqual(bufRecebido, bufEsperado)) {
      throw new UnauthorizedException('Secret token do Telegram inválido');
    }

    return true;
  }
}
