import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { AuditoriaService } from '../../../common/auditoria/auditoria.service';
import { CancelarContaReceberUseCase } from '../../../contas-a-receber/aplicacao/casos-de-uso/cancelar-conta-receber.usecase';
import { CONTAS_RECEBER_REPOSITORIO, ContasReceberRepositorioPort } from '../../../contas-a-receber/aplicacao/portas/contas-receber-repositorio.port';
import { LANCAMENTOS_REPOSITORIO, LancamentosRepositorioPort } from '../../../lancamentos-contabeis/aplicacao/portas/lancamentos-repositorio.port';
import { NOTAS_FISCAIS_EMITIDAS_REPOSITORIO, NotasFiscaisEmitidasRepositorioPort } from '../portas/notas-fiscais-emitidas-repositorio.port';

const MOTIVO_ESTORNO = 'Exclusão da importação externa de NFS-e';

/**
 * Desfaz uma conciliação externa (importação em lote/manual, ver
 * ConfirmarImportacaoLoteNfseUseCase) -- nunca mexe em nota 'emitida' via nosso próprio ADN
 * (essa tem evento real no governo, cancelamento é só via CancelarNfseUseCase). Estorna o
 * lançamento (nunca edita/apaga, mesmo princípio de ExcluirImportacaoEsocialUseCase) e volta a
 * nota pra 'rascunho', liberando pra reimportar.
 *
 * Dois caminhos pro lançamento, espelhando GerarLancamentoNfseEmitidaService:
 * - A prazo: existe uma Conta a Receber vinculada (`nota_fiscal_emitida_id`) -- bloqueia se já
 *   teve recebimento, senão estorna o lançamento dela e cancela a conta.
 * - À vista: não existe Conta a Receber, o lançamento foi direto com
 *   `documento_referencia = nota.id` -- estorna direto.
 */
@Injectable()
export class ExcluirConciliacaoNfseUseCase {
  constructor(
    @Inject(NOTAS_FISCAIS_EMITIDAS_REPOSITORIO) private readonly repositorio: NotasFiscaisEmitidasRepositorioPort,
    @Inject(CONTAS_RECEBER_REPOSITORIO) private readonly contasReceberRepositorio: ContasReceberRepositorioPort,
    @Inject(LANCAMENTOS_REPOSITORIO) private readonly lancamentosRepositorio: LancamentosRepositorioPort,
    private readonly cancelarContaReceber: CancelarContaReceberUseCase,
    private readonly auditoria: AuditoriaService,
  ) {}

  async executar(notaId: string, empresaId: string, usuarioId: string): Promise<void> {
    const nota = await this.repositorio.buscarPorId(notaId, empresaId);
    if (!nota) {
      throw new NotFoundException('NFS-e emitida não encontrada');
    }
    if (nota.situacao !== 'conciliada_externamente') {
      throw new BadRequestException(`Só é possível excluir a conciliação de NFS-e "conciliada_externamente" (atual: "${nota.situacao}")`);
    }

    if (nota.situacaoLancamento === 'com_lancamento') {
      const contasVinculadas = await this.contasReceberRepositorio.listarPorEmpresa(empresaId, { notaFiscalEmitidaId: nota.id });
      const contaReceber = contasVinculadas[0] ?? null;

      if (contaReceber) {
        if (contaReceber.valorRecebido > 0) {
          throw new BadRequestException('A conta a receber desta nota já tem recebimento registrado -- estorne o recebimento antes de excluir esta importação');
        }
        const lancamentoId = await this.lancamentosRepositorio.buscarIdAtivoPorDocumentoReferencia(contaReceber.id);
        if (lancamentoId) {
          await this.lancamentosRepositorio.estornar(lancamentoId, MOTIVO_ESTORNO, usuarioId);
        }
        await this.cancelarContaReceber.executar(contaReceber.id, empresaId, usuarioId);
      } else {
        const lancamentoId = await this.lancamentosRepositorio.buscarIdAtivoPorDocumentoReferencia(nota.id);
        if (lancamentoId) {
          await this.lancamentosRepositorio.estornar(lancamentoId, MOTIVO_ESTORNO, usuarioId);
        }
      }
    }

    await this.repositorio.reverterConciliacaoExterna(notaId);

    await this.auditoria.registrar({
      usuarioId,
      empresaId,
      acao: 'EXCLUIR_CONCILIACAO_NFSE',
      recurso: `notas_fiscais_emitidas:${notaId}`,
      dadosAntigos: { chaveAcesso: nota.chaveAcesso, numeroNfse: nota.numeroNfse },
    });
  }
}
