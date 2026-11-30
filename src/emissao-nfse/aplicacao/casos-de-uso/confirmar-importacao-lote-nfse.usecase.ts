import { Inject, Injectable } from '@nestjs/common';
import { AuditoriaService } from '../../../common/auditoria/auditoria.service';
import { parseNotasFiscaisExternas } from '../../../notas-servico/dominio/parser-notas-fiscais-externas';
import { GerarLancamentoNfseEmitidaService, ModoRecebimentoNfse } from '../../dominio/gerar-lancamento-nfse-emitida.service';
import { StorageNfseEmitidaService } from '../../infraestrutura/storage-nfse-emitida.service';
import { NOTAS_FISCAIS_EMITIDAS_REPOSITORIO, NotasFiscaisEmitidasRepositorioPort } from '../portas/notas-fiscais-emitidas-repositorio.port';

const TOLERANCIA_VALOR = 0.01;

export interface ParImportacaoLote {
  notaId: string;
  numeroNfse: string;
  modoRecebimento: ModoRecebimentoNfse;
}

/** Aplica de fato a conciliação escolhida na prévia (PreVisualizarImportacaoLoteNfseUseCase) --
 * reparseia o XML (nunca confia em valor mandado pelo frontend) e processa cada par
 * independente: erro num item não aborta o lote inteiro, só entra no array `erros`. */
@Injectable()
export class ConfirmarImportacaoLoteNfseUseCase {
  constructor(
    @Inject(NOTAS_FISCAIS_EMITIDAS_REPOSITORIO) private readonly repositorio: NotasFiscaisEmitidasRepositorioPort,
    private readonly storage: StorageNfseEmitidaService,
    private readonly gerarLancamento: GerarLancamentoNfseEmitidaService,
    private readonly auditoria: AuditoriaService,
  ) {}

  async executar(
    empresaId: string,
    xmlLote: string,
    pares: ParImportacaoLote[],
    usuarioId: string,
  ): Promise<{ confirmados: number; erros: { numeroNfse: string; mensagem: string }[] }> {
    const itensXml = parseNotasFiscaisExternas(xmlLote);
    const itensPorNumero = new Map(itensXml.map((item) => [item.numeroNfse, item]));

    const xmlNfseRef = await this.storage.armazenar(empresaId, 'nfse', xmlLote);

    let confirmados = 0;
    const erros: { numeroNfse: string; mensagem: string }[] = [];

    for (const par of pares) {
      try {
        const item = itensPorNumero.get(par.numeroNfse);
        if (!item) {
          throw new Error('Nota não encontrada no XML informado');
        }

        const nota = await this.repositorio.buscarPorId(par.notaId, empresaId);
        if (!nota) {
          throw new Error('Rascunho não encontrado');
        }
        if (nota.situacao !== 'rascunho' && nota.situacao !== 'falha_transmissao') {
          throw new Error(`Só é possível conciliar externamente NFS-e em "rascunho" ou "falha_transmissao" (atual: "${nota.situacao}")`);
        }
        if (Math.abs(item.valorServico - nota.valorServico) > TOLERANCIA_VALOR) {
          throw new Error(`Valor do XML (${item.valorServico}) não confere com o rascunho (${nota.valorServico})`);
        }

        const notaAtualizada = await this.repositorio.registrarConciliacaoExterna(par.notaId, {
          chaveAcesso: item.codigoOuChaveAcesso,
          numeroNfse: item.numeroNfse,
          xmlNfseRef,
        });

        await this.auditoria.registrar({
          usuarioId,
          empresaId,
          acao: 'CONCILIAR_NFSE_EXTERNA',
          recurso: `notas_fiscais_emitidas:${par.notaId}`,
          dadosNovos: { chaveAcesso: notaAtualizada.chaveAcesso, numeroNfse: notaAtualizada.numeroNfse },
        });

        try {
          const configuracao = await this.repositorio.buscarConfiguracaoLancamentos(empresaId);
          if (configuracao) {
            await this.gerarLancamento.executar(notaAtualizada, configuracao, usuarioId, par.modoRecebimento);
            await this.repositorio.marcarLancamentoEfetuado(par.notaId);
          }
        } catch {
          // Best-effort: a conciliação já foi confirmada com sucesso, o lançamento automático
          // que falhar fica recuperável depois via botão manual "Efetuar lançamento".
        }

        confirmados++;
      } catch (erro) {
        erros.push({ numeroNfse: par.numeroNfse, mensagem: erro instanceof Error ? erro.message : 'Falha desconhecida' });
      }
    }

    return { confirmados, erros };
  }
}
