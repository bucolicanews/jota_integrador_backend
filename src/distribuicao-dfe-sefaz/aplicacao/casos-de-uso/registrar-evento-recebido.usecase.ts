import { Inject, Injectable } from '@nestjs/common';
import { NOTAS_FISCAIS_REPOSITORIO, NotasFiscaisRepositorioPort } from '../../../notas-fiscais/aplicacao/portas/notas-fiscais-repositorio.port';
import { StorageNotasFiscaisService } from '../../../notas-fiscais/infraestrutura/storage-notas-fiscais.service';
import { parseEventoNfe } from '../../dominio/parser-evento-nfe';

/** tpEvento de cancelamento -- único que reflete em notas_fiscais.cancelada_em. Os demais (ex. 110110 carta de correção) só ficam em notas_fiscais_eventos. */
const TP_EVENTO_CANCELAMENTO = '110111';

/**
 * Processa resEvento/procEventoNFe (schema 'resEvento'/'procEventoNFe' do docZip) --
 * grava sempre em notas_fiscais_eventos (append-only, nota_fiscal_id fica null se o
 * evento chegou antes do procNFe correspondente), e só no cancelamento marca
 * notas_fiscais.cancelada_em. Nunca toca lançamento contábil já criado -- isso continua
 * manual via AprovarNotaFiscalUseCase.
 */
@Injectable()
export class RegistrarEventoRecebidoUseCase {
  constructor(
    @Inject(NOTAS_FISCAIS_REPOSITORIO) private readonly notasFiscaisRepositorio: NotasFiscaisRepositorioPort,
    private readonly storage: StorageNotasFiscaisService,
  ) {}

  async executar(empresaId: string, xmlEvento: string): Promise<void> {
    const resumo = parseEventoNfe(xmlEvento);
    const notaExistente = await this.notasFiscaisRepositorio.buscarPorChave(empresaId, resumo.chaveAcesso);
    const xmlStorageRef = await this.storage.armazenar(empresaId, xmlEvento);

    await this.notasFiscaisRepositorio.registrarEventoRecebido({
      empresaId,
      notaFiscalId: notaExistente?.id ?? null,
      chaveAcesso: resumo.chaveAcesso,
      tipoEvento: resumo.tipoEvento,
      numeroSequencial: resumo.numeroSequencial,
      protocolo: resumo.protocolo,
      xmlStorageRef,
    });

    if (resumo.tipoEvento === TP_EVENTO_CANCELAMENTO && notaExistente) {
      await this.notasFiscaisRepositorio.marcarCancelada(notaExistente.id, resumo.dataEvento ?? new Date().toISOString());
    }
  }
}
