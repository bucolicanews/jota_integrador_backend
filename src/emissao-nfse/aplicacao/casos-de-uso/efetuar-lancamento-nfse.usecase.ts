import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { AuditoriaService } from '../../../common/auditoria/auditoria.service';
import { GerarLancamentoNfseEmitidaService, ModoRecebimentoNfse } from '../../dominio/gerar-lancamento-nfse-emitida.service';
import { NOTAS_FISCAIS_EMITIDAS_REPOSITORIO, NotasFiscaisEmitidasRepositorioPort } from '../portas/notas-fiscais-emitidas-repositorio.port';

/** Botão manual de fallback -- usado quando a nota já está 'emitida'/'conciliada_externamente'
 * mas ficou 'sem_lancamento' porque a configuração de contas não existia ainda no momento do
 * gatilho automático (TransmitirNfseUseCase/ConfirmarImportacaoLoteNfseUseCase). Mesmo papel de
 * EfetuarLancamentoImportacaoEsocialUseCase. */
@Injectable()
export class EfetuarLancamentoNfseUseCase {
  constructor(
    @Inject(NOTAS_FISCAIS_EMITIDAS_REPOSITORIO) private readonly repositorio: NotasFiscaisEmitidasRepositorioPort,
    private readonly gerarLancamento: GerarLancamentoNfseEmitidaService,
    private readonly auditoria: AuditoriaService,
  ) {}

  async executar(notaId: string, empresaId: string, usuarioId: string, modoRecebimento: ModoRecebimentoNfse): Promise<{ contaReceberId: string | null }> {
    const nota = await this.repositorio.buscarPorId(notaId, empresaId);
    if (!nota) {
      throw new NotFoundException('NFS-e emitida não encontrada');
    }
    if (nota.situacao !== 'emitida' && nota.situacao !== 'conciliada_externamente') {
      throw new BadRequestException(`Só é possível efetuar lançamento de NFS-e "emitida" ou "conciliada_externamente" (atual: "${nota.situacao}")`);
    }
    if (nota.situacaoLancamento === 'com_lancamento') {
      throw new BadRequestException('Esta NFS-e já tem lançamento -- nada a fazer');
    }

    const configuracao = await this.repositorio.buscarConfiguracaoLancamentos(empresaId);
    if (!configuracao) {
      throw new BadRequestException('Configure as contas de lançamento da NFS-e antes de efetuar o lançamento (Configurações > NFS-e)');
    }

    const contaReceberId = await this.gerarLancamento.executar(nota, configuracao, usuarioId, modoRecebimento);
    await this.repositorio.marcarLancamentoEfetuado(notaId);

    await this.auditoria.registrar({
      usuarioId,
      empresaId,
      acao: 'EFETUAR_LANCAMENTO_NFSE',
      recurso: `notas_fiscais_emitidas:${notaId}`,
      dadosNovos: { contaReceberId },
    });

    return { contaReceberId };
  }
}
