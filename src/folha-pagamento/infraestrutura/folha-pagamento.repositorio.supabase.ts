import { BadRequestException, Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import {
  DadosItemFolhaPagamento,
  DadosNovaFolhaPagamento,
  FolhaPagamento,
  FolhaPagamentoRepositorioPort,
  IdsContasPagarFolha,
  ItemFolhaPagamento,
  StatusFolhaPagamento,
} from '../aplicacao/portas/folha-pagamento-repositorio.port';

interface LinhaFolhaPagamento {
  id: string;
  empresa_id: string;
  funcionario_id: string;
  competencia: string;
  salario_base: number;
  horas_extras_minutos: number;
  horas_extras_valor: number;
  faltas_dias: number;
  faltas_valor: number;
  proventos_total: number;
  inss_empregado_valor: number;
  irrf_valor: number;
  descontos_total: number;
  liquido: number;
  fgts_valor: number;
  inss_patronal_valor: number;
  rat_valor: number;
  terceiros_valor: number;
  status: StatusFolhaPagamento;
  detalhes_calculo: Record<string, unknown>;
  conta_pagar_salario_id: string | null;
  conta_pagar_inss_id: string | null;
  conta_pagar_irrf_id: string | null;
  conta_pagar_fgts_id: string | null;
  conta_pagar_inss_patronal_id: string | null;
  criado_em: string;
}

const COLUNAS =
  'id, empresa_id, funcionario_id, competencia, salario_base, horas_extras_minutos, horas_extras_valor, faltas_dias, faltas_valor, proventos_total, inss_empregado_valor, irrf_valor, descontos_total, liquido, fgts_valor, inss_patronal_valor, rat_valor, terceiros_valor, status, detalhes_calculo, conta_pagar_salario_id, conta_pagar_inss_id, conta_pagar_irrf_id, conta_pagar_fgts_id, conta_pagar_inss_patronal_id, criado_em';

function mapear(linha: LinhaFolhaPagamento): FolhaPagamento {
  return {
    id: linha.id,
    empresaId: linha.empresa_id,
    funcionarioId: linha.funcionario_id,
    competencia: linha.competencia,
    salarioBase: linha.salario_base,
    horasExtrasMinutos: linha.horas_extras_minutos,
    horasExtrasValor: linha.horas_extras_valor,
    faltasDias: linha.faltas_dias,
    faltasValor: linha.faltas_valor,
    proventosTotal: linha.proventos_total,
    inssEmpregadoValor: linha.inss_empregado_valor,
    irrfValor: linha.irrf_valor,
    descontosTotal: linha.descontos_total,
    liquido: linha.liquido,
    fgtsValor: linha.fgts_valor,
    inssPatronalValor: linha.inss_patronal_valor,
    ratValor: linha.rat_valor,
    terceirosValor: linha.terceiros_valor,
    status: linha.status,
    detalhesCalculo: linha.detalhes_calculo,
    contaPagarSalarioId: linha.conta_pagar_salario_id,
    contaPagarInssId: linha.conta_pagar_inss_id,
    contaPagarIrrfId: linha.conta_pagar_irrf_id,
    contaPagarFgtsId: linha.conta_pagar_fgts_id,
    contaPagarInssPatronalId: linha.conta_pagar_inss_patronal_id,
    criadoEm: linha.criado_em,
  };
}

@Injectable()
export class FolhaPagamentoRepositorioSupabase implements FolhaPagamentoRepositorioPort {
  constructor(private readonly supabase: SupabaseService) {}

  async salvarRascunho(dados: DadosNovaFolhaPagamento): Promise<FolhaPagamento> {
    const existente = await this.buscarPorFuncionarioCompetencia(dados.funcionarioId, dados.competencia);
    if (existente && existente.status !== 'rascunho') {
      throw new BadRequestException(`Folha de ${dados.competencia} já está "${existente.status}" -- não pode ser recalculada por cima. Reabrir não é suportado nesta fase.`);
    }

    const linha = {
      empresa_id: dados.empresaId,
      funcionario_id: dados.funcionarioId,
      competencia: dados.competencia,
      salario_base: dados.salarioBase,
      horas_extras_minutos: dados.horasExtrasMinutos,
      horas_extras_valor: dados.horasExtrasValor,
      faltas_dias: dados.faltasDias,
      faltas_valor: dados.faltasValor,
      proventos_total: dados.proventosTotal,
      inss_empregado_valor: dados.inssEmpregadoValor,
      irrf_valor: dados.irrfValor,
      descontos_total: dados.descontosTotal,
      liquido: dados.liquido,
      fgts_valor: dados.fgtsValor,
      inss_patronal_valor: dados.inssPatronalValor,
      rat_valor: dados.ratValor,
      terceiros_valor: dados.terceirosValor,
      detalhes_calculo: dados.detalhesCalculo,
      criado_por: dados.criadoPor,
    };

    const { data, error } = await this.supabase.admin
      .from('folha_pagamento')
      .upsert(linha, { onConflict: 'funcionario_id,competencia' })
      .select(COLUNAS)
      .single();

    if (error || !data) throw new InternalServerErrorException(`Falha ao salvar folha de pagamento: ${error?.message}`);
    return mapear(data);
  }

  async buscarPorId(id: string, empresaId: string): Promise<FolhaPagamento | null> {
    const { data, error } = await this.supabase.admin.from('folha_pagamento').select(COLUNAS).eq('id', id).eq('empresa_id', empresaId).maybeSingle();

    if (error) throw new InternalServerErrorException(`Falha ao buscar folha de pagamento: ${error.message}`);
    return data ? mapear(data) : null;
  }

  async buscarPorFuncionarioCompetencia(funcionarioId: string, competencia: string): Promise<FolhaPagamento | null> {
    const { data, error } = await this.supabase.admin
      .from('folha_pagamento')
      .select(COLUNAS)
      .eq('funcionario_id', funcionarioId)
      .eq('competencia', competencia)
      .maybeSingle();

    if (error) throw new InternalServerErrorException(`Falha ao buscar folha de pagamento: ${error.message}`);
    return data ? mapear(data) : null;
  }

  async listarPorEmpresaCompetencia(empresaId: string, competencia: string): Promise<FolhaPagamento[]> {
    const { data, error } = await this.supabase.admin
      .from('folha_pagamento')
      .select(COLUNAS)
      .eq('empresa_id', empresaId)
      .eq('competencia', competencia);

    if (error) throw new InternalServerErrorException(`Falha ao listar folhas de pagamento: ${error.message}`);
    return (data as LinhaFolhaPagamento[]).map(mapear);
  }

  async marcarStatus(id: string, status: StatusFolhaPagamento): Promise<void> {
    const { error } = await this.supabase.admin.from('folha_pagamento').update({ status }).eq('id', id);
    if (error) throw new InternalServerErrorException(`Falha ao atualizar status da folha de pagamento: ${error.message}`);
  }

  async gravarContasPagarIds(id: string, ids: IdsContasPagarFolha): Promise<void> {
    const atualizacao: Record<string, unknown> = {};
    if (ids.contaPagarSalarioId !== undefined) atualizacao.conta_pagar_salario_id = ids.contaPagarSalarioId;
    if (ids.contaPagarInssId !== undefined) atualizacao.conta_pagar_inss_id = ids.contaPagarInssId;
    if (ids.contaPagarIrrfId !== undefined) atualizacao.conta_pagar_irrf_id = ids.contaPagarIrrfId;
    if (ids.contaPagarFgtsId !== undefined) atualizacao.conta_pagar_fgts_id = ids.contaPagarFgtsId;
    if (ids.contaPagarInssPatronalId !== undefined) atualizacao.conta_pagar_inss_patronal_id = ids.contaPagarInssPatronalId;

    const { error } = await this.supabase.admin.from('folha_pagamento').update(atualizacao).eq('id', id);
    if (error) throw new InternalServerErrorException(`Falha ao gravar contas a pagar da folha: ${error.message}`);
  }

  async salvarItens(folhaPagamentoId: string, itens: DadosItemFolhaPagamento[]): Promise<void> {
    const { error: erroDelete } = await this.supabase.admin.from('folha_pagamento_itens').delete().eq('folha_pagamento_id', folhaPagamentoId);
    if (erroDelete) throw new InternalServerErrorException(`Falha ao limpar itens anteriores da folha: ${erroDelete.message}`);

    if (itens.length === 0) return;

    const linhas = itens.map((item) => ({
      folha_pagamento_id: folhaPagamentoId,
      rubrica_id: item.rubricaId,
      nome_rubrica: item.nomeRubrica,
      tipo: item.tipo,
      valor: item.valor,
    }));
    const { error: erroInsert } = await this.supabase.admin.from('folha_pagamento_itens').insert(linhas);
    if (erroInsert) throw new InternalServerErrorException(`Falha ao salvar itens da folha: ${erroInsert.message}`);
  }

  async listarItens(folhaPagamentoId: string): Promise<ItemFolhaPagamento[]> {
    interface LinhaItemFolhaPagamento {
      id: string;
      folha_pagamento_id: string;
      rubrica_id: string;
      nome_rubrica: string;
      tipo: 'provento' | 'desconto';
      valor: number;
      conta_pagar_id: string | null;
    }

    const { data, error } = await this.supabase.admin
      .from('folha_pagamento_itens')
      .select('id, folha_pagamento_id, rubrica_id, nome_rubrica, tipo, valor, conta_pagar_id')
      .eq('folha_pagamento_id', folhaPagamentoId);

    if (error) throw new InternalServerErrorException(`Falha ao listar itens da folha: ${error.message}`);
    return ((data ?? []) as LinhaItemFolhaPagamento[]).map((linha) => ({
      id: linha.id,
      folhaPagamentoId: linha.folha_pagamento_id,
      rubricaId: linha.rubrica_id,
      nomeRubrica: linha.nome_rubrica,
      tipo: linha.tipo,
      valor: linha.valor,
      contaPagarId: linha.conta_pagar_id,
    }));
  }

  async gravarContaPagarItem(itemId: string, contaPagarId: string): Promise<void> {
    const { error } = await this.supabase.admin.from('folha_pagamento_itens').update({ conta_pagar_id: contaPagarId }).eq('id', itemId);
    if (error) throw new InternalServerErrorException(`Falha ao gravar conta a pagar do item da folha: ${error.message}`);
  }
}
