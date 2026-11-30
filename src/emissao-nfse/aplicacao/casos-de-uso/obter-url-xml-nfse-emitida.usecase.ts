import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { StorageNfseEmitidaService } from '../../infraestrutura/storage-nfse-emitida.service';
import { NOTAS_FISCAIS_EMITIDAS_REPOSITORIO, NotasFiscaisEmitidasRepositorioPort } from '../portas/notas-fiscais-emitidas-repositorio.port';

@Injectable()
export class ObterUrlXmlNfseEmitidaUseCase {
  constructor(
    @Inject(NOTAS_FISCAIS_EMITIDAS_REPOSITORIO) private readonly repositorio: NotasFiscaisEmitidasRepositorioPort,
    private readonly storage: StorageNfseEmitidaService,
  ) {}

  async executar(id: string, empresaId: string): Promise<{ url: string; expiraEmSegundos: number }> {
    const nota = await this.repositorio.buscarPorId(id, empresaId);
    if (!nota) throw new NotFoundException('NFS-e emitida não encontrada');
    if (!nota.xmlNfseRef) throw new BadRequestException('Nenhum XML definitivo disponível pra esta nota ainda');
    return this.storage.gerarUrlAssinada(nota.xmlNfseRef);
  }
}
