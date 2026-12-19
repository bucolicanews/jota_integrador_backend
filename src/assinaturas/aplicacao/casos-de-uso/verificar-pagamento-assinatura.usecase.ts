import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  PAGAMENTOS_ASSINATURA_CREDITOS_REPOSITORIO,
  PagamentoAssinaturaCredito,
  PagamentosAssinaturaCreditosRepositorioPort,
} from '../portas/pagamentos-assinatura-creditos-repositorio.port';
import { ProcessarWebhookPagbankCreditosUseCase } from './processar-webhook-pagbank-creditos.usecase';

/**
 * "Verificar na PagBank" manual -- cobre o caso do webhook nunca ter chegado (ex: URL
 * errada configurada em produção, já aconteceu) sem abrir uma porta de "forçar pago sem
 * checar": reusa o MESMO usecase do webhook, que sempre reconsulta a ordem via API antes
 * de confirmar qualquer coisa (nunca confia em status local nem em corpo de notificação).
 */
@Injectable()
export class VerificarPagamentoAssinaturaUseCase {
  constructor(
    @Inject(PAGAMENTOS_ASSINATURA_CREDITOS_REPOSITORIO) private readonly repositorio: PagamentosAssinaturaCreditosRepositorioPort,
    private readonly processarWebhook: ProcessarWebhookPagbankCreditosUseCase,
  ) {}

  async executar(empresaId: string, pagamentoId: string): Promise<PagamentoAssinaturaCredito> {
    const pagamento = await this.repositorio.buscarPorId(pagamentoId);
    if (!pagamento || pagamento.empresaId !== empresaId) {
      throw new NotFoundException('Pagamento não encontrado');
    }
    if (!pagamento.pagbankOrderId) {
      throw new BadRequestException('Pagamento ainda não tem ordem PagBank gerada');
    }
    if (pagamento.status !== 'pago') {
      await this.processarWebhook.executar({ data: { id: pagamento.pagbankOrderId } });
    }

    const atualizado = await this.repositorio.buscarPorId(pagamentoId);
    if (!atualizado) {
      throw new NotFoundException('Pagamento não encontrado');
    }
    return atualizado;
  }
}
