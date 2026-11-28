import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { NotaFiscalEmitida } from '../../dominio/nota-fiscal-emitida';
import { NOTAS_FISCAIS_EMITIDAS_REPOSITORIO, NotasFiscaisEmitidasRepositorioPort } from '../portas/notas-fiscais-emitidas-repositorio.port';
import { CriarRascunhoNfseEntrada, CriarRascunhoNfseUseCase } from './criar-rascunho-nfse.usecase';

/**
 * CONFIRMADO contra o manual oficial "Manual dos Contribuintes - Emissor Público Nacional"
 * (gov.br/nfse, lido em 2026-11-21): substituição é automática do lado do ADN -- a Sefin
 * Nacional reconhece, dentro do próprio DPS novo, o campo `infDPS/subst/chSubstda` (chave da
 * NFS-e antiga) e gera o Evento de Cancelamento por Substituição sozinha, vinculando as duas
 * notas. NUNCA chamar `CancelarNfseUseCase` antes de substituir -- isso cancelaria a nota
 * antiga sem vínculo de substituição, e a emissão nova criaria uma 3ª nota desconectada.
 *
 * Esta classe só cria o RASCUNHO da nota nova (com `substituicao` setado) -- igual a
 * qualquer rascunho, NÃO transmite sozinha (decisão de 2 passos manuais). A nota antiga só
 * é marcada 'substituida' dentro de `TransmitirNfseUseCase`, quando a nota nova transmitir
 * com sucesso de fato -- ver `nota.substituiNfseEmitidaId`.
 */
@Injectable()
export class SubstituirNfseUseCase {
  constructor(
    @Inject(NOTAS_FISCAIS_EMITIDAS_REPOSITORIO) private readonly notasEmitidasRepositorio: NotasFiscaisEmitidasRepositorioPort,
    private readonly criarRascunhoNfse: CriarRascunhoNfseUseCase,
  ) {}

  async executar(
    notaAntigaId: string,
    codigoMotivo: string,
    descricaoMotivo: string | undefined,
    dadosNovoRascunho: CriarRascunhoNfseEntrada,
  ): Promise<NotaFiscalEmitida> {
    const notaAntiga = await this.notasEmitidasRepositorio.buscarPorId(notaAntigaId, dadosNovoRascunho.empresaId);
    if (!notaAntiga) {
      throw new NotFoundException('NFS-e emitida não encontrada');
    }
    if (notaAntiga.situacao !== 'emitida') {
      throw new BadRequestException(`Só é possível substituir NFS-e com situação "emitida" (atual: "${notaAntiga.situacao}")`);
    }
    if (!notaAntiga.chaveAcesso) {
      throw new BadRequestException('NFS-e sem chave de acesso -- inconsistência, não é possível substituir');
    }

    return this.criarRascunhoNfse.executar({
      ...dadosNovoRascunho,
      substituicao: { notaAntigaId, chaveNfseSubstituida: notaAntiga.chaveAcesso, codigoMotivo, descricaoMotivo },
    });
  }
}
