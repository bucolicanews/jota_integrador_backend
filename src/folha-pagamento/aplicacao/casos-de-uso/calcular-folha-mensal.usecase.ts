import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { ObterResumoMensalUseCase } from '../../../ponto-eletronico/aplicacao/casos-de-uso/obter-resumo-mensal.usecase';
import { aplicarItensRubrica, ItemRubricaAplicado } from '../../dominio/aplicar-itens-rubrica';
import { calcularDescontoFaltas, calcularValorHoraExtra } from '../../dominio/calculo-proventos-descontos';
import { calcularEncargosPatronais } from '../../dominio/calculo-inss-patronal';
import { calcularFgts } from '../../dominio/calculo-fgts';
import { calcularInssEmpregado } from '../../dominio/calculo-inss-empregado';
import { ParametrosIrrf2026, calcularIrrf } from '../../dominio/calculo-irrf';
import { CalculoFolhaBloqueadoError, devePagarInssPatronal } from '../../dominio/gate-inss-patronal';
import { CONFIGURACOES_FOLHA_REPOSITORIO, ConfiguracoesFolhaRepositorioPort } from '../portas/configuracoes-folha-repositorio.port';
import { FOLHA_PAGAMENTO_REPOSITORIO, FolhaPagamento, FolhaPagamentoRepositorioPort } from '../portas/folha-pagamento-repositorio.port';
import { FUNCIONARIO_RUBRICAS_FIXAS_REPOSITORIO, FuncionarioRubricasFixasRepositorioPort } from '../portas/funcionario-rubricas-fixas-repositorio.port';
import { FUNCIONARIOS_REPOSITORIO, FuncionariosRepositorioPort } from '../portas/funcionarios-repositorio.port';
import { RUBRICAS_FOLHA_REPOSITORIO, RubricasFolhaRepositorioPort } from '../portas/rubricas-folha-repositorio.port';
import { TABELAS_TRIBUTARIAS_REPOSITORIO, TabelasTributariasRepositorioPort } from '../portas/tabelas-tributarias-repositorio.port';

/** Mapeia o jsonb `parametros` da tabela_tributaria tipo='irrf' (snake_case, ver 20261116000001) pro formato da função pura (camelCase). */
function mapearParametrosIrrf(parametros: Record<string, number>): ParametrosIrrf2026 {
  return {
    isencaoAte: parametros.isencao_ate,
    redutorAte: parametros.redutor_ate,
    redutorConstante: parametros.redutor_constante,
    redutorCoeficiente: parametros.redutor_coeficiente,
    deducaoPorDependente: parametros.deducao_por_dependente,
    descontoSimplificado: parametros.desconto_simplificado,
  };
}

export interface ItemAvulsoEntrada {
  rubricaId: string;
  valor: number;
}

/**
 * Orquestra o cálculo da folha de um funcionário numa competência: busca funcionário/
 * empresa/config/tabelas vigentes, roda as funções puras de domínio, grava SEMPRE como
 * `rascunho` (fechamento/lançamento é responsabilidade de `FecharFolhaMensalUseCase`).
 * Recalcular (chamar de novo pra mesma competência) substitui o rascunho anterior --
 * `salvarRascunho` do repositório rejeita se o status já não for `rascunho`.
 *
 * `itens` (rubricas avulsas) entram no bruto/descontos e, conforme as flags de incidência da
 * rubrica, nas bases de INSS/IRRF/FGTS ANTES de rodar as funções puras de imposto -- ver
 * `aplicarItensRubrica`. INSS patronal/RAT/terceiros usa a mesma base ajustada do INSS do
 * empregado (é a mesma remuneração que compõe a folha, só a alíquota muda).
 */
@Injectable()
export class CalcularFolhaMensalUseCase {
  constructor(
    @Inject(FUNCIONARIOS_REPOSITORIO) private readonly funcionariosRepo: FuncionariosRepositorioPort,
    @Inject(FOLHA_PAGAMENTO_REPOSITORIO) private readonly folhaRepo: FolhaPagamentoRepositorioPort,
    @Inject(CONFIGURACOES_FOLHA_REPOSITORIO) private readonly configFolhaRepo: ConfiguracoesFolhaRepositorioPort,
    @Inject(TABELAS_TRIBUTARIAS_REPOSITORIO) private readonly tabelasRepo: TabelasTributariasRepositorioPort,
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepo: EmpresasRepositorioPort,
    @Inject(RUBRICAS_FOLHA_REPOSITORIO) private readonly rubricasRepo: RubricasFolhaRepositorioPort,
    @Inject(FUNCIONARIO_RUBRICAS_FIXAS_REPOSITORIO) private readonly funcionarioRubricasFixasRepo: FuncionarioRubricasFixasRepositorioPort,
    private readonly obterResumoMensal: ObterResumoMensalUseCase,
  ) {}

  async executar(funcionarioId: string, empresaId: string, competencia: string, criadoPor: string, itens: ItemAvulsoEntrada[] = []): Promise<FolhaPagamento> {
    const funcionario = await this.funcionariosRepo.buscarPorId(funcionarioId, empresaId);
    if (!funcionario) throw new NotFoundException('Funcionário não encontrado');
    if (!funcionario.ativo) throw new BadRequestException('Funcionário inativo -- não é possível calcular folha');

    const empresa = await this.empresasRepo.buscarPorId(empresaId);
    if (!empresa) throw new NotFoundException('Empresa não encontrada');
    if (!empresa.regimeTributario) {
      throw new BadRequestException('Empresa sem regime tributário definido -- não é possível decidir INSS patronal');
    }

    const [ano, mes] = competencia.split('-').map(Number);

    let horasExtrasMinutos = 0;
    let faltasDias = 0;
    let jornadaMinutos = 0;
    if (funcionario.usuarioId) {
      const resumo = await this.obterResumoMensal.executar(funcionario.usuarioId, ano, mes);
      horasExtrasMinutos = resumo.extra100Minutos;
      faltasDias = resumo.diasComFaltaInjustificada;
      jornadaMinutos = resumo.jornadaMinutos;
    }

    const configFolha = await this.configFolhaRepo.buscarPorEmpresa(empresaId);
    if (horasExtrasMinutos > 0 && !configFolha?.percentualHoraExtra) {
      throw new CalculoFolhaBloqueadoError('Configure o percentual de hora extra em configuracoes_folha_pagamento antes de calcular -- há horas extras registradas no ponto eletrônico');
    }

    const horasExtrasValor = calcularValorHoraExtra(funcionario.salarioBase, jornadaMinutos / 60, horasExtrasMinutos, configFolha?.percentualHoraExtra ?? 0);
    const faltasValor = calcularDescontoFaltas(funcionario.salarioBase, faltasDias);

    // Rubricas fixas (comissão %/gratificação cadastrada na ficha) entram automático todo
    // fechamento -- se o chamador passar um item avulso com o mesmo rubricaId, esse item
    // SOBRESCREVE o valor fixo daquele mês (ajuste pontual), nunca soma os dois.
    const fixas = await this.funcionarioRubricasFixasRepo.listarPorFuncionario(funcionarioId);
    const entradasPorRubrica = new Map<string, number>();
    for (const fixa of fixas) {
      const valorResolvido = fixa.valor ?? Math.round(funcionario.salarioBase * (fixa.percentual! / 100) * 100) / 100;
      entradasPorRubrica.set(fixa.rubricaId, valorResolvido);
    }
    for (const entrada of itens) {
      entradasPorRubrica.set(entrada.rubricaId, entrada.valor);
    }

    const itensAplicados: ItemRubricaAplicado[] = [];
    for (const [rubricaId, valor] of entradasPorRubrica) {
      const rubrica = await this.rubricasRepo.buscarPorId(rubricaId, empresaId);
      if (!rubrica) throw new BadRequestException(`Rubrica ${rubricaId} não encontrada nesta empresa`);
      if (!rubrica.ativo) throw new BadRequestException(`Rubrica "${rubrica.nome}" está inativa`);
      itensAplicados.push({
        rubricaId: rubrica.id,
        nome: rubrica.nome,
        tipo: rubrica.tipo,
        valor,
        incideInss: rubrica.incideInss,
        incideIrrf: rubrica.incideIrrf,
        incideFgts: rubrica.incideFgts,
      });
    }
    const resultadoItens = aplicarItensRubrica(itensAplicados);

    const baseSalarial = Math.round((funcionario.salarioBase + horasExtrasValor) * 100) / 100;
    const proventosTotal = Math.round((baseSalarial + resultadoItens.proventosAdicional) * 100) / 100;
    const baseInss = Math.round((baseSalarial + resultadoItens.baseInssAdicional) * 100) / 100;
    const baseIrrf = Math.round((baseSalarial + resultadoItens.baseIrrfAdicional) * 100) / 100;
    const baseFgts = Math.round((baseSalarial + resultadoItens.baseFgtsAdicional) * 100) / 100;

    const tabelaInss = await this.tabelasRepo.obterVigente('inss', competencia, empresaId);
    if (!tabelaInss) throw new BadRequestException(`Tabela INSS não cadastrada para a competência ${competencia}`);
    const inssEmpregadoValor = calcularInssEmpregado(baseInss, tabelaInss.faixas);

    const tabelaIrrf = await this.tabelasRepo.obterVigente('irrf', competencia, empresaId);
    if (!tabelaIrrf) throw new BadRequestException(`Tabela IRRF não cadastrada para a competência ${competencia}`);
    const resultadoIrrf = calcularIrrf(baseIrrf, inssEmpregadoValor, 0, tabelaIrrf.faixas, mapearParametrosIrrf(tabelaIrrf.parametros));

    const descontosTotal = Math.round((faltasValor + inssEmpregadoValor + resultadoIrrf.impostoFinal + resultadoItens.descontosAdicional) * 100) / 100;
    const liquido = Math.round((proventosTotal - faltasValor - inssEmpregadoValor - resultadoIrrf.impostoFinal - resultadoItens.descontosAdicional) * 100) / 100;

    const tabelaFgts = await this.tabelasRepo.obterVigente('fgts', competencia, empresaId);
    if (!tabelaFgts) throw new BadRequestException(`Tabela FGTS não cadastrada para a competência ${competencia}`);
    const fgtsValor = calcularFgts(baseFgts, tabelaFgts.parametros.aliquota_percentual);

    let inssPatronalValor = 0;
    let ratValor = 0;
    let terceirosValor = 0;
    const devePagar = devePagarInssPatronal(empresa.regimeTributario, configFolha?.anexoSimplesNacional ?? null);
    if (devePagar) {
      if (configFolha?.ratAliquotaPercentual == null || configFolha?.terceirosPercentual == null) {
        throw new CalculoFolhaBloqueadoError('Configure RAT e percentual de terceiros em configuracoes_folha_pagamento antes de calcular -- esta empresa deve recolher INSS patronal');
      }
      const tabelaInssPatronal = await this.tabelasRepo.obterVigente('inss_patronal', competencia, empresaId);
      if (!tabelaInssPatronal) throw new BadRequestException(`Tabela INSS patronal não cadastrada para a competência ${competencia}`);
      const encargos = calcularEncargosPatronais(
        baseInss,
        tabelaInssPatronal.parametros.aliquota_percentual,
        configFolha.ratAliquotaPercentual,
        configFolha.fapAjuste ?? 1,
        configFolha.terceirosPercentual,
      );
      inssPatronalValor = encargos.inssPatronal;
      ratValor = encargos.rat;
      terceirosValor = encargos.terceiros;
    }

    const folha = await this.folhaRepo.salvarRascunho({
      empresaId,
      funcionarioId,
      competencia: `${competencia}-01`,
      salarioBase: funcionario.salarioBase,
      horasExtrasMinutos,
      horasExtrasValor,
      faltasDias,
      faltasValor,
      proventosTotal,
      inssEmpregadoValor,
      irrfValor: resultadoIrrf.impostoFinal,
      descontosTotal,
      liquido,
      fgtsValor,
      inssPatronalValor,
      ratValor,
      terceirosValor,
      detalhesCalculo: { irrf: resultadoIrrf, tabelaInssId: tabelaInss.id, tabelaIrrfId: tabelaIrrf.id, tabelaFgtsId: tabelaFgts.id },
      criadoPor,
    });

    await this.folhaRepo.salvarItens(
      folha.id,
      itensAplicados.map((item) => ({ rubricaId: item.rubricaId, nomeRubrica: item.nome, tipo: item.tipo, valor: item.valor })),
    );

    return folha;
  }
}
