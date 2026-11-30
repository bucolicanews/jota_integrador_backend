import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { CriarContaReceberUseCase } from '../../contas-a-receber/aplicacao/casos-de-uso/criar-conta-receber.usecase';
import { VincularNotaFiscalEmitidaUseCase } from '../../contas-a-receber/aplicacao/casos-de-uso/vincular-nota-fiscal-emitida.usecase';
import { LANCAMENTOS_REPOSITORIO, LancamentosRepositorioPort } from '../../lancamentos-contabeis/aplicacao/portas/lancamentos-repositorio.port';
import { ConfiguracaoLancamentosNfse } from '../aplicacao/portas/notas-fiscais-emitidas-repositorio.port';
import { NotaFiscalEmitida } from './nota-fiscal-emitida';

export type ModoRecebimentoNfse = 'avista' | 'aprazo';

/** Usado pelo gatilho automático (TransmitirNfseUseCase/ConfirmarImportacaoLoteNfseUseCase, quando a
 * configuração de contas já existe) e por EfetuarLancamentoNfseUseCase (botão manual de
 * fallback, quando a nota ficou 'sem_lancamento' por falta de configuração na hora).
 *
 * 'aprazo' (regime de competência, comportamento original): CriarContaReceberUseCase cria a
 * conta a receber E o lançamento em partida dobrada (Débito ativo/Crédito receita) numa
 * chamada só -- mesmo papel de GerarTitulosFolhaEsocialService.
 * 'avista': NFS-e não carrega forma de pagamento no XML (ao contrário da NFCe em
 * AprovarNotaFiscalUseCase, que lê indPag/tPag do XML) -- quem decide é o contador, no
 * momento de gerar o lançamento. Lança direto Débito Caixa/Banco (`config.contaCaixaId`) /
 * Crédito receita, SEM criar Contas a Receber (mesma decisão de produto já tomada pra NFCe
 * em dinheiro: venda à vista não é "a receber"). */
@Injectable()
export class GerarLancamentoNfseEmitidaService {
  constructor(
    private readonly criarContaReceber: CriarContaReceberUseCase,
    private readonly vincularNota: VincularNotaFiscalEmitidaUseCase,
    @Inject(LANCAMENTOS_REPOSITORIO) private readonly lancamentos: LancamentosRepositorioPort,
  ) {}

  async executar(nota: NotaFiscalEmitida, config: ConfiguracaoLancamentosNfse, criadoPor: string, modoRecebimento: ModoRecebimentoNfse): Promise<string | null> {
    if (modoRecebimento === 'avista') {
      if (!config.contaCaixaId) {
        throw new BadRequestException('Configure a conta de recebimento à vista antes de lançar uma NFS-e como paga à vista (Configurações > NFS-e)');
      }

      await this.lancamentos.criar({
        empresaId: nota.empresaId,
        dataCompetencia: nota.dataCompetencia,
        historico: `Recebimento à vista -- NFS-e ${nota.serie}/${nota.numeroDps}`,
        documentoReferencia: nota.id,
        origem: 'notas_fiscais',
        partidas: [
          { contaId: config.contaCaixaId, tipo: 'debito', valor: nota.valorServico },
          { contaId: config.contaReceitaId, tipo: 'credito', valor: nota.valorServico },
        ],
        criadoPor,
      });

      return null;
    }

    const contaReceberId = await this.criarContaReceber.executar({
      empresaId: nota.empresaId,
      clienteId: nota.tomadorClienteId,
      clienteNome: nota.tomadorNome ?? nota.tomadorCnpj ?? nota.tomadorCpf ?? '',
      descricao: `NFS-e ${nota.serie}/${nota.numeroDps}`,
      contaPatrimonialId: config.contaAtivoId,
      contaResultadoId: config.contaReceitaId,
      dataEmissao: nota.dataCompetencia,
      criadoPor,
      modo: 'unico',
      valor: nota.valorServico,
      quantidadeParcelas: 1,
      primeiroVencimento: nota.dataCompetencia,
      intervaloDias: 0,
    });

    await this.vincularNota.executar(contaReceberId, nota.empresaId, nota.id, criadoPor);

    return contaReceberId;
  }
}
