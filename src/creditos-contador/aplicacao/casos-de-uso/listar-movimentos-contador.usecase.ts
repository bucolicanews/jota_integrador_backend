import { Inject, Injectable } from '@nestjs/common';
import {
  CREDITOS_CONTADOR_REPOSITORIO,
  CreditosContadorRepositorioPort,
  MovimentoCreditoContador,
} from '../portas/creditos-contador-repositorio.port';

@Injectable()
export class ListarMovimentosContadorUseCase {
  constructor(
    @Inject(CREDITOS_CONTADOR_REPOSITORIO) private readonly creditosContadorRepositorio: CreditosContadorRepositorioPort,
  ) {}

  async executar(contadorId: string): Promise<MovimentoCreditoContador[]> {
    return this.creditosContadorRepositorio.listarMovimentos(contadorId);
  }
}
