import { Inject, Injectable } from '@nestjs/common';
import { CREDITOS_CONTADOR_REPOSITORIO, CreditosContadorRepositorioPort } from '../portas/creditos-contador-repositorio.port';

@Injectable()
export class CreditarCreditosContadorUseCase {
  constructor(
    @Inject(CREDITOS_CONTADOR_REPOSITORIO) private readonly creditosContadorRepositorio: CreditosContadorRepositorioPort,
  ) {}

  async executar(contadorId: string, quantidade: number, motivo: string): Promise<number> {
    return this.creditosContadorRepositorio.creditar(contadorId, quantidade, motivo);
  }
}
