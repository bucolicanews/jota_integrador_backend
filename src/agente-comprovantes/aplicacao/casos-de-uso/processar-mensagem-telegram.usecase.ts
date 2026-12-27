import { Inject, Injectable } from '@nestjs/common';
import { SupabaseService } from '../../../common/supabase/supabase.service';
import { TecladoInlineTelegram, TelegramBotClient } from '../../infraestrutura/telegram-bot.client';
import { ConfirmarLancamentoPropostoUseCase } from './confirmar-lancamento-proposto.usecase';
import { ProcessarComprovanteUseCase } from './processar-comprovante.usecase';
import { RejeitarLancamentoPropostoUseCase } from './rejeitar-lancamento-proposto.usecase';
import { TELEGRAM_VINCULOS_REPOSITORIO, TelegramVinculosRepositorioPort } from '../portas/telegram-vinculos-repositorio.port';

const MODULO = 'agente_comprovantes';
const PREFIXO_CONFIRMAR = 'confirmar:';
const PREFIXO_REJEITAR = 'rejeitar:';

interface UpdateTelegram {
  message?: {
    chat: { id: number };
    message_id: number;
    text?: string;
    document?: { file_id: string; mime_type?: string };
    photo?: Array<{ file_id: string; width: number; height: number }>;
  };
  callback_query?: {
    id: string;
    data?: string;
    message?: { chat: { id: number }; message_id: number };
  };
}

function teclado(comprovanteId: string): TecladoInlineTelegram {
  return {
    inline_keyboard: [
      [
        { text: 'Confirmar ✅', callback_data: `${PREFIXO_CONFIRMAR}${comprovanteId}` },
        { text: 'Rejeitar ❌', callback_data: `${PREFIXO_REJEITAR}${comprovanteId}` },
      ],
    ],
  };
}

/** Entry point do webhook -- roteia update do Telegram pro usecase certo. Nunca confia em empresaId vindo do payload: sempre resolvido via chat_id -> telegram_vinculos. */
@Injectable()
export class ProcessarMensagemTelegramUseCase {
  constructor(
    @Inject(TELEGRAM_VINCULOS_REPOSITORIO) private readonly vinculos: TelegramVinculosRepositorioPort,
    private readonly supabase: SupabaseService,
    private readonly bot: TelegramBotClient,
    private readonly processarComprovante: ProcessarComprovanteUseCase,
    private readonly confirmarLancamento: ConfirmarLancamentoPropostoUseCase,
    private readonly rejeitarLancamento: RejeitarLancamentoPropostoUseCase,
  ) {}

  async executar(update: UpdateTelegram): Promise<void> {
    if (update.callback_query) {
      await this.tratarCallback(update.callback_query);
      return;
    }
    if (update.message) {
      await this.tratarMensagem(update.message);
    }
  }

  private async tratarMensagem(mensagem: NonNullable<UpdateTelegram['message']>): Promise<void> {
    const chatId = String(mensagem.chat.id);
    const vinculo = await this.vinculos.obterPorChatId(chatId);

    if (!vinculo) {
      const codigo = mensagem.text?.trim().match(/^\/vincular\s+(\S+)$/i)?.[1];
      if (codigo) {
        try {
          await this.vinculos.vincularPorCodigo(codigo, chatId);
          await this.bot.sendMessage(chatId, '✅ Chat vinculado! Agora é só mandar o comprovante (foto ou PDF) por aqui.');
        } catch {
          await this.bot.sendMessage(chatId, '❌ Código inválido ou expirado -- gere um novo na tela de configurações.');
        }
        return;
      }
      await this.bot.sendMessage(chatId, 'Chat ainda não vinculado. Gere um código na tela de configurações e mande "/vincular <CODIGO>" aqui.');
      return;
    }

    const { data: temModulo } = await this.supabase.admin.rpc('empresa_tem_modulo', { p_empresa_id: vinculo.empresaId, p_modulo: MODULO });
    if (!temModulo) {
      await this.bot.sendMessage(chatId, 'Este recurso não está habilitado pra sua empresa no momento.');
      return;
    }

    const anexo = mensagem.document ?? (mensagem.photo ? mensagem.photo[mensagem.photo.length - 1] : undefined);
    if (!anexo) {
      await this.bot.sendMessage(chatId, 'Manda o comprovante como foto ou PDF pra eu analisar.');
      return;
    }

    const arquivo = await this.bot.baixarArquivo(anexo.file_id);
    const mimeType = 'mime_type' in anexo && anexo.mime_type ? anexo.mime_type : 'image/jpeg';

    const comprovante = await this.processarComprovante.executar({
      empresaId: vinculo.empresaId,
      arquivo,
      mimeType,
      canal: 'telegram',
      telegramChatId: chatId,
      telegramMessageId: String(mensagem.message_id),
    });

    if (comprovante.status === 'erro') {
      await this.bot.sendMessage(chatId, `❌ Não consegui processar: ${comprovante.erroMensagem}`);
      return;
    }

    const avisoMapeamento = comprovante.categoriaMapeada ? '' : '\n⚠️ Categoria sem conta mapeada -- revise na tela antes de confirmar.';
    await this.bot.sendMessage(
      chatId,
      `Comprovante lido:\nValor: R$ ${comprovante.valorExtraido?.toFixed(2)}\nData: ${comprovante.dataExtraida}\nCategoria: ${comprovante.categoriaSugerida}${avisoMapeamento}`,
      teclado(comprovante.id),
    );
  }

  private async tratarCallback(callback: NonNullable<UpdateTelegram['callback_query']>): Promise<void> {
    const chatId = callback.message ? String(callback.message.chat.id) : null;
    if (!chatId || !callback.data) return;

    const vinculo = await this.vinculos.obterPorChatId(chatId);
    if (!vinculo) {
      await this.bot.responderCallback(callback.id, 'Chat não vinculado.');
      return;
    }
    if (!vinculo.geradoPor) {
      // Vínculo antigo, de antes do campo `gerado_por` existir -- não deveria acontecer em
      // dado novo, mas sem isso não tem a quem atribuir o confirmado_por/criado_por.
      await this.bot.responderCallback(callback.id, 'Vínculo sem usuário responsável -- gere um novo código na tela de configurações.');
      return;
    }

    try {
      if (callback.data.startsWith(PREFIXO_CONFIRMAR)) {
        const comprovanteId = callback.data.slice(PREFIXO_CONFIRMAR.length);
        await this.confirmarLancamento.executar(comprovanteId, vinculo.empresaId, vinculo.geradoPor);
        await this.bot.responderCallback(callback.id, 'Confirmado ✅');
      } else if (callback.data.startsWith(PREFIXO_REJEITAR)) {
        const comprovanteId = callback.data.slice(PREFIXO_REJEITAR.length);
        await this.rejeitarLancamento.executar(comprovanteId, vinculo.empresaId, vinculo.geradoPor);
        await this.bot.responderCallback(callback.id, 'Rejeitado ❌');
      }
      if (callback.message) await this.bot.editarTeclado(chatId, callback.message.message_id, null);
    } catch (erro) {
      await this.bot.responderCallback(callback.id, (erro as Error).message ?? 'Falha ao processar');
    }
  }
}
