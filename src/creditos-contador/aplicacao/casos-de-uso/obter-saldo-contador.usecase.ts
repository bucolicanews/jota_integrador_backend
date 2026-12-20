import { Inject, Injectable } from '@nestjs/common';
import { CREDITOS_CONTADOR_REPOSITORIO, CreditosContadorRepositorioPort } from '../portas/creditos-contador-repositorio.port';

@Injectable()
export class ObterSaldoContadorUseCase {
  constructor(
    @Inject(CREDITOS_CONTADOR_REPOSITORIO) private readonly creditosContadorRepositorio: CreditosContadorRepositorioPort,
  ) {}

  async executar(contadorId: string): Promise<number> {
    return this.creditosContadorRepositorio.obterSaldo(contadorId);
  }
}
