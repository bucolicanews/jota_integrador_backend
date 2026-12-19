import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';

const formatarMoeda = (valor: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor);

/**
 * Envio do link de pagamento pendente ("cliente paga depois") -- mesmo provedor (Resend)
 * já usado pelo código de 2FA (Email2faService), provider próprio porque o assunto/corpo
 * não tem nada a ver com 2FA.
 */
@Injectable()
export class EmailLinkPagamentoService {
  private readonly logger = new Logger(EmailLinkPagamentoService.name);
  private readonly resend: Resend | null;
  private readonly from: string;

  constructor(config: ConfigService) {
    const apiKey = config.get<string>('RESEND_API_KEY');
    this.resend = apiKey ? new Resend(apiKey) : null;
    this.from = config.get<string>('RESEND_2FA_FROM') || 'JOTA FISCAL <nao-responda@jotafiscal.com.br>';
    if (!apiKey) {
      this.logger.warn('RESEND_API_KEY não configurada -- envio de link de pagamento por email vai falhar.');
    }
  }

  async enviarLinkPagamento(params: {
    email: string;
    empresaRazaoSocial: string;
    planoNome: string;
    valorTotal: number;
    link: string;
  }): Promise<void> {
    if (!this.resend) {
      throw new InternalServerErrorException('Envio de email não configurado (RESEND_API_KEY ausente) -- avise o suporte.');
    }

    const { error } = await this.resend.emails.send({
      from: this.from,
      to: params.email,
      subject: `Pagamento pendente -- ${params.planoNome}`,
      html: `
        <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
          <p>Olá! ${params.empresaRazaoSocial} tem um pagamento pendente:</p>
          <p style="font-size: 18px; font-weight: 700; margin: 16px 0;">${params.planoNome} -- ${formatarMoeda(params.valorTotal)}</p>
          <p style="margin: 24px 0;">
            <a href="${params.link}" style="background:#2563eb;color:#fff;padding:12px 20px;border-radius:6px;text-decoration:none;font-weight:600;">Pagar agora</a>
          </p>
          <p style="color:#71717A;font-size:13px;">Escolha PIX ou cartão de crédito na própria página de pagamento.</p>
        </div>
      `,
    });

    if (error) {
      throw new InternalServerErrorException(error.message || 'Falha ao enviar email');
    }
  }
}
