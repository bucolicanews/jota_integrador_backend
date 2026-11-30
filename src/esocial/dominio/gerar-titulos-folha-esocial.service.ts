import { Injectable } from '@nestjs/common';
import { CriarContaPagarUseCase } from '../../contas-a-pagar/aplicacao/casos-de-uso/criar-conta-pagar.usecase';
import { ultimoDiaDoMes } from '../../apuracao-simples/dominio/receita-mensal';
import { ConfiguracaoLancamentosEsocial } from '../aplicacao/portas/esocial-repositorio.port';

export interface ParametrosGerarTitulosFolha {
  empresaId: string;
  competencia: string;
  config: ConfiguracaoLancamentosEsocial;
  brutoSalarios: number;
  brutoProLabore: number;
  totalInss: number;
  totalFgts: number;
  criadoPor: string;
}

/** Extraído de ImportarRemuneracaoEsocialUseCase -- mesma lógica de gerar os títulos "Folha
 * -- ..." é reusada por EfetuarLancamentoImportacaoEsocialUseCase, quando a importação foi
 * confirmada sem config (status sem_lancamento) e o contador configura as contas depois. */
@Injectable()
export class GerarTitulosFolhaEsocialService {
  constructor(private readonly criarContaPagar: CriarContaPagarUseCase) {}

  async executar(params: ParametrosGerarTitulosFolha): Promise<string[]> {
    const dataEmissao = `${params.competencia}-01`;
    const primeiroVencimento = ultimoDiaDoMes(dataEmissao);
    const contasPagarIds: string[] = [];

    const criar = async (fornecedor: string, contaResultadoId: string, contaPatrimonialId: string, valor: number) => {
      const id = await this.criarContaPagar.executar({
        empresaId: params.empresaId,
        fornecedorId: null,
        fornecedor,
        descricao: `${fornecedor} -- competência ${params.competencia} (importação S-1200)`,
        contaPatrimonialId,
        contaResultadoId,
        dataEmissao,
        criadoPor: params.criadoPor,
        modo: 'unico',
        valor,
        quantidadeParcelas: 1,
        primeiroVencimento,
        intervaloDias: 0,
      });
      contasPagarIds.push(id);
    };

    const config = params.config;
    if (params.brutoSalarios > 0) await criar('Folha -- Salários', config.contaDespesaSalarioId, config.contaPassivoSalarioAPagarId, params.brutoSalarios);
    if (params.brutoProLabore > 0) await criar('Folha -- Pró-labore', config.contaDespesaProLaboreId, config.contaPassivoProLaboreAPagarId, params.brutoProLabore);
    if (params.totalInss > 0) await criar('Folha -- INSS a recolher', config.contaDespesaInssId, config.contaPassivoInssId, params.totalInss);
    if (params.totalFgts > 0 && config.contaDespesaFgtsId && config.contaPassivoFgtsId) {
      await criar('Folha -- FGTS a recolher', config.contaDespesaFgtsId, config.contaPassivoFgtsId, params.totalFgts);
    }

    return contasPagarIds;
  }
}
