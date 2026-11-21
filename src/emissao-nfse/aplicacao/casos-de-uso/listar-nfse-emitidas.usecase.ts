import { Inject, Injectable } from '@nestjs/common';
import { NotaFiscalEmitida } from '../../dominio/nota-fiscal-emitida';
import { NOTAS_FISCAIS_EMITIDAS_REPOSITORIO, NotasFiscaisEmitidasRepositorioPort } from '../portas/notas-fiscais-emitidas-repositorio.port';

@Injectable()
export class ListarNfseEmitidasUseCase {
  constructor(
    @Inject(NOTAS_FISCAIS_EMITIDAS_REPOSITORIO) private readonly repositorio: NotasFiscaisEmitidasRepositorioPort,
  ) {}

  async executar(empresaId: string): Promise<NotaFiscalEmitida[]> {
    return this.repositorio.listarPorEmpresa(empresaId);
  }
}
