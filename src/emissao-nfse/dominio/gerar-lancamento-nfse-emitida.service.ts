import { Injectable } from '@nestjs/common';
import { CriarContaReceberUseCase } from '../../contas-a-receber/aplicacao/casos-de-uso/criar-conta-receber.usecase';
import { VincularNotaFiscalEmitidaUseCase } from '../../contas-a-receber/aplicacao/casos-de-uso/vincular-nota-fiscal-emitida.usecase';
import { ConfiguracaoLancamentosNfse } from '../aplicacao/portas/notas-fiscais-emitidas-repositorio.port';
import { NotaFiscalEmitida } from './nota-fiscal-emitida';

/** Usado pelo gatilho automático (TransmitirNfseUseCase/ConfirmarImportacaoLoteNfseUseCase, quando a
 * configuração de contas já existe) e por EfetuarLancamentoNfseUseCase (botão manual de
 * fallback, quando a nota ficou 'sem_lancamento' por falta de configuração na hora). Mesmo
 * papel de GerarTitulosFolhaEsocialService: CriarContaReceberUseCase já cria a conta a
 * receber E o lançamento em partida dobrada (Débito ativo/Crédito receita) numa chamada só. */
@Injectable()
export class GerarLancamentoNfseEmitidaService {
  constructor(
    private readonly criarContaReceber: CriarContaReceberUseCase,
    private readonly vincularNota: VincularNotaFiscalEmitidaUseCase,
  ) {}

  async executar(nota: NotaFiscalEmitida, config: ConfiguracaoLancamentosNfse, criadoPor: string): Promise<string> {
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
