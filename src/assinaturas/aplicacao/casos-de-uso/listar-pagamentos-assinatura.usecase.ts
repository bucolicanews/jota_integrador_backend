import { Inject, Injectable } from '@nestjs/common';
import {
  PAGAMENTOS_ASSINATURA_CREDITOS_REPOSITORIO,
  PagamentoAssinaturaCredito,
  PagamentosAssinaturaCreditosRepositorioPort,
} from '../portas/pagamentos-assinatura-creditos-repositorio.port';

/** Histórico completo (pendente/pago/falhou) de uma empresa -- contador acompanha, revoga pendente travado ou verifica na PagBank se já foi pago. */
@Injectable()
export class ListarPagamentosAssinaturaUseCase {
  constructor(
    @Inject(PAGAMENTOS_ASSINATURA_CREDITOS_REPOSITORIO) private readonly repositorio: PagamentosAssinaturaCreditosRepositorioPort,
  ) {}

  async executar(empresaId: string): Promise<PagamentoAssinaturaCredito[]> {
    return this.repositorio.listarPorEmpresa(empresaId);
  }
}
