import { Inject, Injectable } from '@nestjs/common';
import { LANCAMENTOS_REPOSITORIO, LancamentosRepositorioPort } from '../../lancamentos-contabeis/aplicacao/portas/lancamentos-repositorio.port';
import { ComprovanteRecebido } from './comprovante-recebido';

/**
 * Chamado só depois da confirmação humana (ConfirmarLancamentoPropostoUseCase) -- nunca
 * direto do processamento da LLM. Lançamento avulso (débito despesa / crédito caixa-banco),
 * não é baixa de uma parcela de contas a pagar agendada (comprovante fotografado é
 * despesa já consumada, não um título previsto -- ver stretch de match contra conta a
 * pagar aberta, fora do v1).
 */
@Injectable()
export class GerarLancamentoComprovanteService {
  constructor(@Inject(LANCAMENTOS_REPOSITORIO) private readonly lancamentos: LancamentosRepositorioPort) {}

  async executar(comprovante: ComprovanteRecebido, criadoPor: string): Promise<string> {
    if (!comprovante.contaDebitoId || !comprovante.contaCreditoId || comprovante.valorExtraido === null || comprovante.dataExtraida === null) {
      throw new Error('Comprovante sem dados extraídos suficientes pra gerar lançamento');
    }

    return this.lancamentos.criar({
      empresaId: comprovante.empresaId,
      dataCompetencia: comprovante.dataExtraida,
      historico: `Comprovante Telegram: ${comprovante.descricaoSugerida ?? comprovante.categoriaSugerida ?? 'despesa'}`,
      documentoReferencia: comprovante.id,
      origem: 'comprovante_telegram',
      partidas: [
        { contaId: comprovante.contaDebitoId, tipo: 'debito', valor: comprovante.valorExtraido },
        { contaId: comprovante.contaCreditoId, tipo: 'credito', valor: comprovante.valorExtraido },
      ],
      criadoPor,
    });
  }
}
