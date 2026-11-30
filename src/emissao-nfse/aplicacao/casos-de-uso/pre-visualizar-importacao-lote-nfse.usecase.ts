import { Inject, Injectable } from '@nestjs/common';
import { parseNotasFiscaisExternas } from '../../../notas-servico/dominio/parser-notas-fiscais-externas';
import { NotaFiscalEmitida } from '../../dominio/nota-fiscal-emitida';
import { NOTAS_FISCAIS_EMITIDAS_REPOSITORIO, NotasFiscaisEmitidasRepositorioPort } from '../portas/notas-fiscais-emitidas-repositorio.port';

const TOLERANCIA_VALOR = 0.01;

export interface CandidatoImportacaoLote {
  id: string;
  serie: string;
  numeroDps: number;
  valorServico: number;
  dataCompetencia: string;
  tomadorNome: string | null;
}

export interface ItemPreviewImportacaoLote {
  numeroNfse: string;
  codigoOuChaveAcesso: string;
  competencia: string;
  valorServico: number;
  tomadorNome: string | null;
  /** Repassados pro frontend conseguir pré-preencher "Cadastrar rascunho" direto do item do XML quando status='sem_correspondencia'. */
  tomadorCnpj: string | null;
  tomadorCpf: string | null;
  status: 'pareada' | 'ambigua' | 'sem_correspondencia';
  notaIdSugerida: string | null;
  candidatos: CandidatoImportacaoLote[];
}

function mesmoMes(dataA: string, dataB: string): boolean {
  return dataA.slice(0, 7) === dataB.slice(0, 7);
}

function paraCandidato(nota: NotaFiscalEmitida): CandidatoImportacaoLote {
  return {
    id: nota.id,
    serie: nota.serie,
    numeroDps: nota.numeroDps,
    valorServico: nota.valorServico,
    dataCompetencia: nota.dataCompetencia,
    tomadorNome: nota.tomadorNome,
  };
}

/** Só leitura -- parseia o XML do lote exportado da prefeitura (ABRASF) ou colado da NFS-e
 * Nacional/ADN e sugere, pra cada nota do arquivo, qual rascunho dessa empresa provavelmente
 * corresponde (mesmo valor com tolerância de 1 centavo + mesmo mês de competência). Nunca
 * grava nada -- a decisão final (inclusive override manual) é do ConfirmarImportacaoLoteNfseUseCase. */
@Injectable()
export class PreVisualizarImportacaoLoteNfseUseCase {
  constructor(@Inject(NOTAS_FISCAIS_EMITIDAS_REPOSITORIO) private readonly repositorio: NotasFiscaisEmitidasRepositorioPort) {}

  async executar(empresaId: string, xmlLote: string): Promise<ItemPreviewImportacaoLote[]> {
    const itensXml = parseNotasFiscaisExternas(xmlLote);
    const todasAsNotas = await this.repositorio.listarPorEmpresa(empresaId);
    const rascunhos = todasAsNotas.filter((n) => n.situacao === 'rascunho' || n.situacao === 'falha_transmissao');

    return itensXml.map((item) => {
      const candidatos = rascunhos.filter(
        (nota) => Math.abs(nota.valorServico - item.valorServico) <= TOLERANCIA_VALOR && mesmoMes(nota.dataCompetencia, item.competencia),
      );

      return {
        numeroNfse: item.numeroNfse,
        codigoOuChaveAcesso: item.codigoOuChaveAcesso,
        competencia: item.competencia,
        valorServico: item.valorServico,
        tomadorNome: item.tomadorNome,
        tomadorCnpj: item.tomadorCnpj,
        tomadorCpf: item.tomadorCpf,
        status: candidatos.length === 1 ? 'pareada' : candidatos.length === 0 ? 'sem_correspondencia' : 'ambigua',
        notaIdSugerida: candidatos.length === 1 ? candidatos[0].id : null,
        candidatos: candidatos.map(paraCandidato),
      };
    });
  }
}
