import { Inject, Injectable } from '@nestjs/common';
import { DirecaoNotaFiscal } from '../../dominio/nota-fiscal';
import { NOTAS_FISCAIS_REPOSITORIO, NotasFiscaisRepositorioPort } from '../portas/notas-fiscais-repositorio.port';

export interface ItemAgregadoApuracaoFiscal {
  direcao: DirecaoNotaFiscal;
  cfop: string;
  cstIcms: string | null;
  cstPis: string | null;
  cstCofins: string | null;
  cstIbsCbs: string | null;
  cstIpi: string | null;
  quantidadeItens: number;
  valorTotal: number;
  valorIcms: number;
  valorIcmsSt: number;
  valorPis: number;
  valorCofins: number;
  valorCbs: number;
  valorIbs: number;
  valorIpi: number;
}

function chaveAgregacao(direcao: DirecaoNotaFiscal, cfop: string, cstIcms: string | null, cstPis: string | null, cstCofins: string | null, cstIbsCbs: string | null, cstIpi: string | null): string {
  return [direcao, cfop, cstIcms ?? '', cstPis ?? '', cstCofins ?? '', cstIbsCbs ?? '', cstIpi ?? ''].join('|');
}

/**
 * Agrega notas_fiscais_itens de um período por CFOP + CST (ICMS/PIS/COFINS/IBS-CBS/IPI) --
 * mesma granularidade que um registro C170 (EFD Fiscal) ou um registro do bloco M (EFD
 * Contribuições) exige, deliberadamente: quando a geração de arquivo SPED de verdade for
 * implementada (rodada futura, layout ainda a formatar), essa agregação já entrega os totais
 * prontos, só falta o formato fixo/posicional. Reaproveita listarPorPeriodo/listarItensPorNotas
 * (já existentes, mesmos usados por ListarItensApuracaoTributariaUseCase). Só considera notas
 * 'aprovada' -- 'capturada'/'rejeitada' não são fato fiscal consumado.
 */
@Injectable()
export class ObterApuracaoFiscalPeriodoUseCase {
  constructor(@Inject(NOTAS_FISCAIS_REPOSITORIO) private readonly repositorio: NotasFiscaisRepositorioPort) {}

  async executar(empresaId: string, dataInicio: string, dataFim: string): Promise<ItemAgregadoApuracaoFiscal[]> {
    const notas = await this.repositorio.listarPorPeriodo(empresaId, dataInicio, dataFim);
    const notasAprovadas = notas.filter((nota) => nota.status === 'aprovada');
    if (notasAprovadas.length === 0) return [];

    const direcaoPorNota = new Map(notasAprovadas.map((nota) => [nota.id, nota.direcao]));
    const itens = await this.repositorio.listarItensPorNotas(notasAprovadas.map((nota) => nota.id));

    const agregados = new Map<string, ItemAgregadoApuracaoFiscal>();
    for (const item of itens) {
      const direcao = direcaoPorNota.get(item.notaFiscalId);
      if (!direcao) continue; // defensivo -- item só de notas aprovadas buscadas acima

      const chave = chaveAgregacao(direcao, item.cfop, item.cstCsosn, item.cstPis, item.cstCofins, item.cstIbsCbs, item.cstIpi);
      const atual = agregados.get(chave) ?? {
        direcao,
        cfop: item.cfop,
        cstIcms: item.cstCsosn,
        cstPis: item.cstPis,
        cstCofins: item.cstCofins,
        cstIbsCbs: item.cstIbsCbs,
        cstIpi: item.cstIpi,
        quantidadeItens: 0,
        valorTotal: 0,
        valorIcms: 0,
        valorIcmsSt: 0,
        valorPis: 0,
        valorCofins: 0,
        valorCbs: 0,
        valorIbs: 0,
        valorIpi: 0,
      };

      atual.quantidadeItens += 1;
      atual.valorTotal += item.valorTotal;
      atual.valorIcms += item.valorIcms;
      atual.valorIcmsSt += item.valorIcmsSt;
      atual.valorPis += item.valorPis;
      atual.valorCofins += item.valorCofins;
      atual.valorCbs += item.valorCbs;
      atual.valorIbs += item.valorIbs;
      atual.valorIpi += item.valorIpi;
      agregados.set(chave, atual);
    }

    return Array.from(agregados.values());
  }
}
