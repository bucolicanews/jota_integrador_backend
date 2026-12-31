import { Inject, Injectable } from '@nestjs/common';
import { AuditoriaService } from '../../../common/auditoria/auditoria.service';
import { CancelarContaReceberUseCase } from '../../../contas-a-receber/aplicacao/casos-de-uso/cancelar-conta-receber.usecase';
import { CONTAS_RECEBER_REPOSITORIO, ContasReceberRepositorioPort } from '../../../contas-a-receber/aplicacao/portas/contas-receber-repositorio.port';
import { LANCAMENTOS_REPOSITORIO, LancamentosRepositorioPort } from '../portas/lancamentos-repositorio.port';

@Injectable()
export class EstornarLancamentoUseCase {
  constructor(
    @Inject(LANCAMENTOS_REPOSITORIO) private readonly repositorio: LancamentosRepositorioPort,
    @Inject(CONTAS_RECEBER_REPOSITORIO) private readonly contasReceber: ContasReceberRepositorioPort,
    private readonly cancelarContaReceber: CancelarContaReceberUseCase,
    private readonly auditoria: AuditoriaService,
  ) {}

  async executar(id: string, motivo: string, executadoPorId: string, empresaId: string): Promise<string> {
    const original = await this.repositorio.obterPorId(id);

    const novoId = await this.repositorio.estornar(id, motivo, executadoPorId);

    await this.auditoria.registrar({
      usuarioId: executadoPorId,
      empresaId,
      acao: 'ESTORNAR_LANCAMENTO_CONTABIL',
      recurso: `lancamentos_contabeis:${id}`,
      dadosNovos: { estornoId: novoId, motivo },
    });

    await this.cancelarContaReceberOrfaSeForOCaso(original?.documentoReferencia ?? null, empresaId, executadoPorId);

    return novoId;
  }

  /**
   * Estornar o lançamento contábil de uma conta a receber deixa o documento "sem
   * lançamento" (ver temLancamentoAtivo em ObterContratoUseCase), mas a conta a receber em
   * si ficava aberta pra sempre -- bug real em produção (conta cancelada só no
   * cabeçalho não bastava, parcela ficava "aberta"). Se o documento referenciado for uma
   * conta a receber sem recebimento e nenhum outro lançamento ativo a substituiu, cancela
   * automaticamente. Nunca lança erro -- é limpeza best-effort, não pode quebrar o estorno.
   */
  private async cancelarContaReceberOrfaSeForOCaso(documentoReferencia: string | null, empresaId: string, executadoPorId: string): Promise<void> {
    if (!documentoReferencia) return;

    const conta = await this.contasReceber.obterPorId(documentoReferencia);
    if (!conta || conta.cancelada || conta.valorRecebido > 0) return;

    const aindaTemLancamentoAtivo = await this.repositorio.existeLancamentoAtivoParaDocumento(documentoReferencia);
    if (aindaTemLancamentoAtivo) return;

    await this.cancelarContaReceber.executar(documentoReferencia, empresaId, executadoPorId);
  }
}
