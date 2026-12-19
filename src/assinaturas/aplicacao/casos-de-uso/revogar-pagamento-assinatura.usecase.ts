import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  PAGAMENTOS_ASSINATURA_CREDITOS_REPOSITORIO,
  PagamentosAssinaturaCreditosRepositorioPort,
} from '../portas/pagamentos-assinatura-creditos-repositorio.port';

/**
 * Cancela manualmente um pagamento 'pendente' que travou (PIX nunca pago, cliente desistiu,
 * etc) -- reusa o mesmo status 'falhou' que já existe pra cartão recusado, já que o efeito
 * é o mesmo: libera o índice único de "1 pendente por empresa" pra poder gerar outro.
 */
@Injectable()
export class RevogarPagamentoAssinaturaUseCase {
  constructor(
    @Inject(PAGAMENTOS_ASSINATURA_CREDITOS_REPOSITORIO) private readonly repositorio: PagamentosAssinaturaCreditosRepositorioPort,
  ) {}

  async executar(empresaId: string, pagamentoId: string): Promise<void> {
    const pagamento = await this.repositorio.buscarPorId(pagamentoId);
    if (!pagamento || pagamento.empresaId !== empresaId) {
      throw new NotFoundException('Pagamento não encontrado');
    }
    if (pagamento.status !== 'pendente') {
      throw new BadRequestException('Só é possível revogar um pagamento pendente');
    }
    await this.repositorio.marcarFalhou(pagamentoId);
  }
}
