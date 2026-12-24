import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';

/**
 * Mesmo provedor (Resend) de EmailLinkPagamentoService/Email2faService -- provider próprio
 * porque o assunto/corpo (vencimento de licença) não tem nada a ver com os outros dois.
 * Nunca lança -- falha de email aqui NUNCA deve derrubar o processamento do cron (a
 * notificação in-app já foi gravada antes desta chamada, o usuário não fica sem aviso
 * nenhum só porque o Resend caiu).
 */
@Injectable()
export class EmailLicencaVencimentoService {
  private readonly logger = new Logger(EmailLicencaVencimentoService.name);
  private readonly resend: Resend | null;
  private readonly from: string;

  constructor(config: ConfigService) {
    const apiKey = config.get<string>('RESEND_API_KEY');
    this.resend = apiKey ? new Resend(apiKey) : null;
    this.from = config.get<string>('RESEND_2FA_FROM') || 'JOTA FISCAL <nao-responda@jotafiscal.com.br>';
    if (!apiKey) {
      this.logger.warn('RESEND_API_KEY não configurada -- envio de alerta de licença por email vai falhar.');
    }
  }

  async enviarAlertaVencimento(params: { email: string; nomeLicenca: string; vencimento: string }): Promise<void> {
    if (!this.resend) {
      this.logger.warn(`Email de vencimento de licença não enviado (RESEND_API_KEY ausente) -- destinatário ${params.email}.`);
      return;
    }

    const vencimentoFormatado = new Date(`${params.vencimento}T00:00:00`).toLocaleDateString('pt-BR');

    try {
      const { error } = await this.resend.emails.send({
        from: this.from,
        to: params.email,
        subject: `Licença a vencer -- ${params.nomeLicenca}`,
        html: `
          <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
            <p>Atenção! A licença abaixo está próxima do vencimento:</p>
            <p style="font-size: 18px; font-weight: 700; margin: 16px 0;">${params.nomeLicenca}</p>
            <p>Vencimento: <strong>${vencimentoFormatado}</strong></p>
            <p style="color:#71717A;font-size:13px;">Acompanhe o passo a passo no quadro de Tarefas do sistema.</p>
          </div>
        `,
      });
      if (error) {
        this.logger.error(`Falha ao enviar email de vencimento de licença pra ${params.email}: ${error.message}`);
      }
    } catch (erro) {
      this.logger.error(`Falha ao enviar email de vencimento de licença pra ${params.email}: ${(erro as Error).message}`);
    }
  }
}
