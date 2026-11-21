import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { NotaFiscalEmitida } from '../../dominio/nota-fiscal-emitida';
import { NOTAS_FISCAIS_EMITIDAS_REPOSITORIO, NotasFiscaisEmitidasRepositorioPort } from '../portas/notas-fiscais-emitidas-repositorio.port';
import { EmitirNfseEntrada, EmitirNfseUseCase } from './emitir-nfse.usecase';

/**
 * CONFIRMADO contra o manual oficial "Manual dos Contribuintes - Emissor Público Nacional"
 * (gov.br/nfse, lido em 2026-11-21): substituição é automática do lado do ADN -- a Sefin
 * Nacional reconhece, dentro do próprio DPS novo, o campo `infDPS/subst/chSubstda` (chave da
 * NFS-e antiga) e gera o Evento de Cancelamento por Substituição sozinha, vinculando as duas
 * notas. NUNCA chamar `CancelarNfseUseCase` antes de substituir -- isso cancelaria a nota
 * antiga sem vínculo de substituição, e a emissão nova criaria uma 3ª nota desconectada.
 * Esta classe só emite a nota nova (com `substituicao` setado) e, no sucesso, registra o
 * vínculo no NOSSO banco (`nfse_substituta_id`) -- o cancelamento em si é 100% do ADN.
 */
@Injectable()
export class SubstituirNfseUseCase {
  constructor(
    @Inject(NOTAS_FISCAIS_EMITIDAS_REPOSITORIO) private readonly notasEmitidasRepositorio: NotasFiscaisEmitidasRepositorioPort,
    private readonly emitirNfse: EmitirNfseUseCase,
  ) {}

  async executar(
    notaAntigaId: string,
    codigoMotivo: string,
    descricaoMotivo: string | undefined,
    dadosNovaEmissao: EmitirNfseEntrada,
  ): Promise<NotaFiscalEmitida> {
    const notaAntiga = await this.notasEmitidasRepositorio.buscarPorId(notaAntigaId, dadosNovaEmissao.empresaId);
    if (!notaAntiga) {
      throw new NotFoundException('NFS-e emitida não encontrada');
    }
    if (notaAntiga.situacao !== 'emitida') {
      throw new BadRequestException(`Só é possível substituir NFS-e com situação "emitida" (atual: "${notaAntiga.situacao}")`);
    }
    if (!notaAntiga.chaveAcesso) {
      throw new BadRequestException('NFS-e sem chave de acesso -- inconsistência, não é possível substituir');
    }

    const notaNova = await this.emitirNfse.executar({
      ...dadosNovaEmissao,
      substituicao: { chaveNfseSubstituida: notaAntiga.chaveAcesso, codigoMotivo, descricaoMotivo },
    });

    await this.notasEmitidasRepositorio.marcarCanceladaOuSubstituida(notaAntigaId, 'substituida', notaNova.id);

    return notaNova;
  }
}
