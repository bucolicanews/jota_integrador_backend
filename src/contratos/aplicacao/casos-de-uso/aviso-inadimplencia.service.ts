import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';
import { NOTIFICACOES_REPOSITORIO, NotificacoesRepositorioPort } from '../../../tarefas/aplicacao/portas/notificacoes-repositorio.port';

export interface DadosAvisoInadimplencia {
  /** null = pula o canal, nunca falha os outros por causa de um dado ausente. */
  emailDestino: string | null;
  telefoneDestino: string | null;
  /** Usuário (EMPRESARIO_DONO da empresa vinculada) que recebe a notificação in-app -- null pula o canal. */
  usuarioDestinoId: string | null;
  nomeDestino: string;
  tituloContrato: string;
  /** Uma linha já pronta (parcela vencida com valor/data, ou "plano em atraso") -- quem chama decide a frase certa, o serviço só distribui nos 3 canais. */
  motivo: string;
}

/**
 * 3 canais em paralelo (email + webhook n8n/WhatsApp + in-app), cada um melhor-esforço --
 * um canal falhar/não configurado nunca derruba os outros nem o cron que chamou isto
 * (ver contratos-inadimplencia.cron.ts). Mesmo padrão de EmailLinkPagamentoService (Resend),
 * provider próprio porque o assunto é cobrança em atraso, não pagamento pendente novo.
 */
@Injectable()
export class AvisoInadimplenciaService {
  private readonly logger = new Logger(AvisoInadimplenciaService.name);
  private readonly resend: Resend | null;
  private readonly from: string;
  private readonly n8nWebhookUrl: string | null;

  constructor(
    config: ConfigService,
    @Inject(NOTIFICACOES_REPOSITORIO) private readonly notificacoes: NotificacoesRepositorioPort,
  ) {
    const apiKey = config.get<string>('RESEND_API_KEY');
    this.resend = apiKey ? new Resend(apiKey) : null;
    this.from = config.get<string>('RESEND_2FA_FROM') || 'JOTA FISCAL <nao-responda@jotafiscal.com.br>';
    // Ausente = canal desligado em silêncio (log uma vez por disparo) -- primeira
    // integração n8n deste repo, nenhum workflow builtin, precisa ser configurado em
    // produção antes do cron de inadimplência surtir efeito nesse canal específico.
    this.n8nWebhookUrl = config.get<string>('N8N_WEBHOOK_URL') || null;
  }

  async avisar(dados: DadosAvisoInadimplencia): Promise<void> {
    const mensagem = `Cobrança em atraso -- ${dados.tituloContrato}: ${dados.motivo}`;

    const resultados = await Promise.allSettled([
      this.enviarEmail(dados, mensagem),
      this.enviarWebhookN8n(dados, mensagem),
      this.criarNotificacaoInApp(dados, mensagem),
    ]);

    resultados.forEach((resultado, indice) => {
      if (resultado.status === 'rejected') {
        const canal = ['email', 'n8n/whatsapp', 'in-app'][indice];
        this.logger.error(`Falha no canal de aviso (${canal}): ${resultado.reason?.message ?? resultado.reason}`);
      }
    });
  }

  private async enviarEmail(dados: DadosAvisoInadimplencia, mensagem: string): Promise<void> {
    if (!this.resend) {
      this.logger.warn('RESEND_API_KEY não configurada -- aviso de inadimplência não enviado por email.');
      return;
    }
    if (!dados.emailDestino) return;

    const { error } = await this.resend.emails.send({
      from: this.from,
      to: dados.emailDestino,
      subject: `Cobrança em atraso -- ${dados.tituloContrato}`,
      html: `
        <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
          <p>Olá, ${dados.nomeDestino}!</p>
          <p style="font-size: 16px; margin: 16px 0;">${mensagem}</p>
          <p style="color:#71717A;font-size:13px;">Regularize o quanto antes pra evitar o bloqueio do acesso.</p>
        </div>
      `,
    });
    if (error) throw new Error(error.message || 'Falha ao enviar email de aviso');
  }

  private async enviarWebhookN8n(dados: DadosAvisoInadimplencia, mensagem: string): Promise<void> {
    if (!this.n8nWebhookUrl) {
      this.logger.warn('N8N_WEBHOOK_URL não configurada -- aviso de inadimplência não enviado por WhatsApp.');
      return;
    }
    if (!dados.telefoneDestino) return;

    const resposta = await fetch(this.n8nWebhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ telefone: dados.telefoneDestino, nome: dados.nomeDestino, mensagem }),
    });
    if (!resposta.ok) throw new Error(`Webhook n8n devolveu HTTP ${resposta.status}`);
  }

  private async criarNotificacaoInApp(dados: DadosAvisoInadimplencia, mensagem: string): Promise<void> {
    if (!dados.usuarioDestinoId) return;
    await this.notificacoes.criar({ usuarioId: dados.usuarioDestinoId, tarefaId: null, mensagem });
  }
}
