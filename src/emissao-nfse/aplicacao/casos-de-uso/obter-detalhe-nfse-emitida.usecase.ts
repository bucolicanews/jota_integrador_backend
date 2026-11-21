import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { NotaFiscalEmitida } from '../../dominio/nota-fiscal-emitida';
import { NOTAS_FISCAIS_EMITIDAS_REPOSITORIO, NotasFiscaisEmitidasRepositorioPort } from '../portas/notas-fiscais-emitidas-repositorio.port';

@Injectable()
export class ObterDetalheNfseEmitidaUseCase {
  constructor(
    @Inject(NOTAS_FISCAIS_EMITIDAS_REPOSITORIO) private readonly repositorio: NotasFiscaisEmitidasRepositorioPort,
  ) {}

  async executar(id: string, empresaId: string): Promise<NotaFiscalEmitida> {
    const nota = await this.repositorio.buscarPorId(id, empresaId);
    if (!nota) throw new NotFoundException('NFS-e emitida não encontrada');
    return nota;
  }
}
