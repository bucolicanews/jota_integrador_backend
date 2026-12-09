import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import {
  DadosAtualizarRubricaFolha,
  DadosNovaRubricaFolha,
  RubricaFolha,
  RubricasFolhaRepositorioPort,
  TipoRubricaFolha,
} from '../aplicacao/portas/rubricas-folha-repositorio.port';

interface LinhaRubricaFolha {
  id: string;
  empresa_id: string;
  nome: string;
  tipo: TipoRubricaFolha;
  incide_inss: boolean;
  incide_irrf: boolean;
  incide_fgts: boolean;
  incide_ferias: boolean;
  incide_decimo_terceiro: boolean;
  conta_despesa_id: string | null;
  conta_passivo_id: string | null;
  ativo: boolean;
  criado_em: string;
}

const COLUNAS =
  'id, empresa_id, nome, tipo, incide_inss, incide_irrf, incide_fgts, incide_ferias, incide_decimo_terceiro, conta_despesa_id, conta_passivo_id, ativo, criado_em';

function mapear(linha: LinhaRubricaFolha): RubricaFolha {
  return {
    id: linha.id,
    empresaId: linha.empresa_id,
    nome: linha.nome,
    tipo: linha.tipo,
    incideInss: linha.incide_inss,
    incideIrrf: linha.incide_irrf,
    incideFgts: linha.incide_fgts,
    incideFerias: linha.incide_ferias,
    incideDecimoTerceiro: linha.incide_decimo_terceiro,
    contaDespesaId: linha.conta_despesa_id,
    contaPassivoId: linha.conta_passivo_id,
    ativo: linha.ativo,
    criadoEm: linha.criado_em,
  };
}

@Injectable()
export class RubricasFolhaRepositorioSupabase implements RubricasFolhaRepositorioPort {
  constructor(private readonly supabase: SupabaseService) {}

  async criar(dados: DadosNovaRubricaFolha): Promise<RubricaFolha> {
    const { data, error } = await this.supabase.admin
      .from('rubricas_folha')
      .insert({
        empresa_id: dados.empresaId,
        nome: dados.nome,
        tipo: dados.tipo,
        incide_inss: dados.incideInss,
        incide_irrf: dados.incideIrrf,
        incide_fgts: dados.incideFgts,
        incide_ferias: dados.incideFerias,
        incide_decimo_terceiro: dados.incideDecimoTerceiro,
        conta_despesa_id: dados.contaDespesaId,
        conta_passivo_id: dados.contaPassivoId,
        criado_por: dados.criadoPor,
      })
      .select(COLUNAS)
      .single();

    if (error || !data) throw new InternalServerErrorException(`Falha ao cadastrar rubrica: ${error?.message}`);
    return mapear(data as LinhaRubricaFolha);
  }

  async buscarPorId(id: string, empresaId: string): Promise<RubricaFolha | null> {
    const { data, error } = await this.supabase.admin.from('rubricas_folha').select(COLUNAS).eq('id', id).eq('empresa_id', empresaId).maybeSingle();

    if (error) throw new InternalServerErrorException(`Falha ao buscar rubrica: ${error.message}`);
    return data ? mapear(data as LinhaRubricaFolha) : null;
  }

  async listarPorEmpresa(empresaId: string, somenteAtivas = true): Promise<RubricaFolha[]> {
    let query = this.supabase.admin.from('rubricas_folha').select(COLUNAS).eq('empresa_id', empresaId).order('nome');
    if (somenteAtivas) query = query.eq('ativo', true);

    const { data, error } = await query;
    if (error) throw new InternalServerErrorException(`Falha ao listar rubricas: ${error.message}`);
    return (data as LinhaRubricaFolha[]).map(mapear);
  }

  async atualizar(id: string, dados: DadosAtualizarRubricaFolha): Promise<void> {
    const atualizacao: Record<string, unknown> = {};
    if (dados.nome !== undefined) atualizacao.nome = dados.nome;
    if (dados.incideInss !== undefined) atualizacao.incide_inss = dados.incideInss;
    if (dados.incideIrrf !== undefined) atualizacao.incide_irrf = dados.incideIrrf;
    if (dados.incideFgts !== undefined) atualizacao.incide_fgts = dados.incideFgts;
    if (dados.incideFerias !== undefined) atualizacao.incide_ferias = dados.incideFerias;
    if (dados.incideDecimoTerceiro !== undefined) atualizacao.incide_decimo_terceiro = dados.incideDecimoTerceiro;
    if (dados.contaDespesaId !== undefined) atualizacao.conta_despesa_id = dados.contaDespesaId;
    if (dados.contaPassivoId !== undefined) atualizacao.conta_passivo_id = dados.contaPassivoId;
    atualizacao.atualizado_em = new Date().toISOString();

    const { error } = await this.supabase.admin.from('rubricas_folha').update(atualizacao).eq('id', id);
    if (error) throw new InternalServerErrorException(`Falha ao atualizar rubrica: ${error.message}`);
  }

  async marcarAtiva(id: string, ativo: boolean): Promise<void> {
    const { error } = await this.supabase.admin.from('rubricas_folha').update({ ativo }).eq('id', id);
    if (error) throw new InternalServerErrorException(`Falha ao atualizar status da rubrica: ${error.message}`);
  }
}
