import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { AuditoriaService } from '../../../common/auditoria/auditoria.service';
import { CONTAS_PAGAR_REPOSITORIO, ContasPagarRepositorioPort } from '../../../contas-a-pagar/aplicacao/portas/contas-pagar-repositorio.port';
import { LANCAMENTOS_REPOSITORIO, LancamentosRepositorioPort } from '../../../lancamentos-contabeis/aplicacao/portas/lancamentos-repositorio.port';
import { ESOCIAL_REPOSITORIO, EsocialRepositorioPort } from '../portas/esocial-repositorio.port';

/**
 * Exclui a importação (arquivos + cabeçalho) e, se já tinha lançamento (status
 * com_lancamento), desfaz a contabilidade por trás: estorna o lançamento de cada título
 * "Folha -- ..." (cria o inverso, nunca edita/apaga o original -- mesmo princípio de sempre,
 * ver EstornarPagamentoUseCase) e marca a conta a pagar como cancelada. Nunca deleta
 * lançamento direto -- é exatamente o anti-padrão do jotaCaixa documentado em
 * 20260911000003_contas_a_pagar_e_receber.sql.
 *
 * Bloqueia a exclusão inteira (nenhum título tocado) se qualquer um dos títulos já tiver
 * pagamento registrado -- nunca deixa a operação pela metade.
 */
@Injectable()
export class ExcluirImportacaoEsocialUseCase {
  constructor(
    @Inject(ESOCIAL_REPOSITORIO) private readonly repositorio: EsocialRepositorioPort,
    @Inject(CONTAS_PAGAR_REPOSITORIO) private readonly contasPagarRepositorio: ContasPagarRepositorioPort,
    @Inject(LANCAMENTOS_REPOSITORIO) private readonly lancamentosRepositorio: LancamentosRepositorioPort,
    private readonly auditoria: AuditoriaService,
  ) {}

  async executar(importacaoId: string, empresaId: string, usuarioId: string): Promise<void> {
    const importacao = await this.repositorio.obterImportacaoPorId(importacaoId);
    if (!importacao || importacao.empresaId !== empresaId) {
      throw new NotFoundException('Importação do eSocial não encontrada');
    }

    const titulos = await this.repositorio.buscarTitulosGeradosDaCompetencia(empresaId, importacao.competencia);

    const contas = await Promise.all(titulos.map((titulo) => this.contasPagarRepositorio.obterPorId(titulo.contaPagarId)));
    const comPagamento = contas.filter((conta) => conta && conta.valorPago > 0);
    if (comPagamento.length > 0) {
      throw new BadRequestException(
        `Título(s) já têm pagamento registrado (${comPagamento.map((c) => c!.fornecedor).join(', ')}) -- estorne o(s) pagamento(s) antes de excluir esta importação`,
      );
    }

    for (const titulo of titulos) {
      if (titulo.lancamentoId) {
        await this.lancamentosRepositorio.estornar(titulo.lancamentoId, 'Exclusão da importação de folha (eSocial)', usuarioId);
      }
      await this.contasPagarRepositorio.cancelar(titulo.contaPagarId);
    }

    await this.repositorio.excluirImportacao(importacaoId);

    await this.auditoria.registrar({
      usuarioId,
      empresaId,
      acao: 'EXCLUIR_IMPORTACAO_ESOCIAL',
      recurso: `importacoes_esocial:${importacaoId}`,
      dadosAntigos: { competencia: importacao.competencia, status: importacao.status, titulosEstornados: titulos.map((t) => t.contaPagarId) },
    });
  }
}
