import { Injectable } from '@nestjs/common';
import { CriarContaPagarUseCase } from '../../contas-a-pagar/aplicacao/casos-de-uso/criar-conta-pagar.usecase';
import { ConfiguracaoLancamentosFolha } from '../aplicacao/portas/configuracoes-lancamentos-folha-repositorio.port';
import { diaDoMesSeguinte, VENCIMENTO_FGTS_DIA, VENCIMENTO_INSS_DIA, VENCIMENTO_INSS_PATRONAL_DIA, VENCIMENTO_IRRF_DIA, VENCIMENTO_SALARIO_DIA } from './vencimentos-folha';

export interface ItemFolhaParaTitulo {
  itemId: string;
  nomeRubrica: string;
  valor: number;
  contaDespesaId: string;
  contaPassivoId: string;
}

export interface ParametrosGerarTitulosFolha {
  empresaId: string;
  competencia: string; // AAAA-MM
  config: ConfiguracaoLancamentosFolha;
  nomeFuncionario: string;
  liquido: number;
  inssEmpregadoValor: number;
  irrfValor: number;
  fgtsValor: number;
  /** INSS patronal + RAT + terceiros já somados -- vão na mesma guia GPS/vencimento, 1 título só em vez de 3 bem pequenos. */
  inssPatronalTotal: number;
  /** Rubricas avulsas com as 2 contas configuradas (o caller já filtrou as sem conta) -- cada uma gera 1 título, vencimento igual ao salário (rubrica acompanha o pagamento do mês, não tem data legal própria). */
  itens: ItemFolhaParaTitulo[];
  criadoPor: string;
}

export interface IdsTitulosFolhaGerados {
  contaPagarSalarioId: string | null;
  contaPagarInssId: string | null;
  contaPagarIrrfId: string | null;
  contaPagarFgtsId: string | null;
  contaPagarInssPatronalId: string | null;
  idsItens: { itemId: string; contaPagarId: string }[];
}

/**
 * Molde de `GerarTitulosFolhaEsocialService` (src/esocial/dominio) -- N obrigações = N
 * chamadas a `CriarContaPagarUseCase`, cada uma com SEU PRÓPRIO vencimento (diferente do
 * eSocial, que usa o mesmo vencimento pra todas).
 *
 * SIMPLIFICAÇÃO CONTÁBIL HERDADA DO PRECEDENTE ESOCIAL, não inventada aqui: trata INSS/
 * IRRF RETIDOS DO EMPREGADO como "despesa" própria (`config.contaDespesaInssId`/
 * `contaDespesaIrrfId`), igual o eSocial já faz. Tecnicamente isso infla a despesa total
 * -- o valor retido do empregado NUNCA é despesa nova da empresa, é só reclassificação do
 * passivo "salário a pagar" pra "INSS/IRRF a recolher" (o salário BRUTO já é a despesa
 * inteira). O jeito contabilmente certo exigiria um lançamento multi-linha (1 débito
 * despesa salário bruto = N créditos passivo), que `CriarContaPagarUseCase` não suporta
 * (só 1 débito/1 crédito por chamada) -- redesenhar isso é fora do escopo desta fase,
 * fica como pendência de revisão contábil explícita, não silenciosa.
 */
@Injectable()
export class GerarTitulosFolhaService {
  constructor(private readonly criarContaPagar: CriarContaPagarUseCase) {}

  async executar(params: ParametrosGerarTitulosFolha): Promise<IdsTitulosFolhaGerados> {
    const dataEmissao = `${params.competencia}-01`;
    const config = params.config;
    const resultado: IdsTitulosFolhaGerados = {
      contaPagarSalarioId: null,
      contaPagarInssId: null,
      contaPagarIrrfId: null,
      contaPagarFgtsId: null,
      contaPagarInssPatronalId: null,
      idsItens: [],
    };

    const criar = async (fornecedor: string, contaResultadoId: string, contaPatrimonialId: string, valor: number, vencimento: string): Promise<string> =>
      this.criarContaPagar.executar({
        empresaId: params.empresaId,
        fornecedorId: null,
        fornecedor,
        descricao: `${fornecedor} -- ${params.nomeFuncionario}, competência ${params.competencia}`,
        contaPatrimonialId,
        contaResultadoId,
        dataEmissao,
        criadoPor: params.criadoPor,
        modo: 'unico',
        valor,
        quantidadeParcelas: 1,
        primeiroVencimento: vencimento,
        intervaloDias: 0,
      });

    if (params.liquido > 0) {
      resultado.contaPagarSalarioId = await criar(
        'Folha -- Salário líquido',
        config.contaDespesaSalarioId,
        config.contaPassivoSalarioAPagarId,
        params.liquido,
        diaDoMesSeguinte(params.competencia, VENCIMENTO_SALARIO_DIA),
      );
    }
    if (params.inssEmpregadoValor > 0) {
      resultado.contaPagarInssId = await criar(
        'Folha -- INSS a recolher',
        config.contaDespesaInssId,
        config.contaPassivoInssId,
        params.inssEmpregadoValor,
        diaDoMesSeguinte(params.competencia, VENCIMENTO_INSS_DIA),
      );
    }
    if (params.irrfValor > 0 && config.contaDespesaIrrfId && config.contaPassivoIrrfId) {
      resultado.contaPagarIrrfId = await criar(
        'Folha -- IRRF a recolher',
        config.contaDespesaIrrfId,
        config.contaPassivoIrrfId,
        params.irrfValor,
        diaDoMesSeguinte(params.competencia, VENCIMENTO_IRRF_DIA),
      );
    }
    if (params.fgtsValor > 0 && config.contaDespesaFgtsId && config.contaPassivoFgtsId) {
      resultado.contaPagarFgtsId = await criar(
        'Folha -- FGTS a recolher',
        config.contaDespesaFgtsId,
        config.contaPassivoFgtsId,
        params.fgtsValor,
        diaDoMesSeguinte(params.competencia, VENCIMENTO_FGTS_DIA),
      );
    }
    if (params.inssPatronalTotal > 0 && config.contaDespesaInssPatronalId && config.contaPassivoInssPatronalId) {
      resultado.contaPagarInssPatronalId = await criar(
        'Folha -- INSS patronal/RAT/terceiros a recolher',
        config.contaDespesaInssPatronalId,
        config.contaPassivoInssPatronalId,
        params.inssPatronalTotal,
        diaDoMesSeguinte(params.competencia, VENCIMENTO_INSS_PATRONAL_DIA),
      );
    }

    for (const item of params.itens) {
      if (item.valor <= 0) continue;
      const contaPagarId = await criar(
        `Folha -- ${item.nomeRubrica}`,
        item.contaDespesaId,
        item.contaPassivoId,
        item.valor,
        diaDoMesSeguinte(params.competencia, VENCIMENTO_SALARIO_DIA),
      );
      resultado.idsItens.push({ itemId: item.itemId, contaPagarId });
    }

    return resultado;
  }
}
