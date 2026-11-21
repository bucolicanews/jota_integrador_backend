import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { GeradorDanfseClient, OpcoesGerarDanfse } from '../../../notas-servico/infraestrutura/gerador-danfse.client';
import { StorageNfseEmitidaService } from '../../infraestrutura/storage-nfse-emitida.service';
import { NOTAS_FISCAIS_EMITIDAS_REPOSITORIO, NotasFiscaisEmitidasRepositorioPort } from '../portas/notas-fiscais-emitidas-repositorio.port';

/** Mesmo serviço Docker local (`GeradorDanfseClient`) já usado por `notas-servico` (ingestão) -- gera o PDF a partir do XML da NFS-e definitiva, lado EMISSÃO agora. */
@Injectable()
export class GerarDanfseNfseEmitidaUseCase {
  constructor(
    @Inject(NOTAS_FISCAIS_EMITIDAS_REPOSITORIO) private readonly repositorio: NotasFiscaisEmitidasRepositorioPort,
    private readonly storage: StorageNfseEmitidaService,
    private readonly geradorDanfse: GeradorDanfseClient,
  ) {}

  async executar(id: string, empresaId: string, opcoes?: OpcoesGerarDanfse): Promise<Buffer> {
    const nota = await this.repositorio.buscarPorId(id, empresaId);
    if (!nota) throw new NotFoundException('NFS-e emitida não encontrada');
    if (!nota.xmlNfseRef) {
      throw new BadRequestException(`NFS-e com situação "${nota.situacao}" não tem XML definitivo pra gerar DANFSe`);
    }

    const xmlNfse = await this.storage.baixar(nota.xmlNfseRef);
    return this.geradorDanfse.gerar(xmlNfse, opcoes);
  }
}
