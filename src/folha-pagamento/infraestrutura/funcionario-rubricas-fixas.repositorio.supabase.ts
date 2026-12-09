import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import {
  DadosNovaRubricaFixaFuncionario,
  FuncionarioRubricaFixa,
  FuncionarioRubricasFixasRepositorioPort,
} from '../aplicacao/portas/funcionario-rubricas-fixas-repositorio.port';

interface LinhaFuncionarioRubricaFixa {
  id: string;
  funcionario_id: string;
  rubrica_id: string;
  valor: number | null;
  percentual: number | null;
  ativo: boolean;
  criado_em: string;
}

const COLUNAS = 'id, funcionario_id, rubrica_id, valor, percentual, ativo, criado_em';

function mapear(linha: LinhaFuncionarioRubricaFixa): FuncionarioRubricaFixa {
  return {
    id: linha.id,
    funcionarioId: linha.funcionario_id,
    rubricaId: linha.rubrica_id,
    valor: linha.valor,
    percentual: linha.percentual,
    ativo: linha.ativo,
    criadoEm: linha.criado_em,
  };
}

@Injectable()
export class FuncionarioRubricasFixasRepositorioSupabase implements FuncionarioRubricasFixasRepositorioPort {
  constructor(private readonly supabase: SupabaseService) {}

  async criar(dados: DadosNovaRubricaFixaFuncionario): Promise<FuncionarioRubricaFixa> {
    const { data, error } = await this.supabase.admin
      .from('funcionario_rubricas_fixas')
      .insert({
        funcionario_id: dados.funcionarioId,
        rubrica_id: dados.rubricaId,
        valor: dados.valor,
        percentual: dados.percentual,
        criado_por: dados.criadoPor,
      })
      .select(COLUNAS)
      .single();

    if (error || !data) throw new InternalServerErrorException(`Falha ao cadastrar rubrica fixa do funcionário: ${error?.message}`);
    return mapear(data as LinhaFuncionarioRubricaFixa);
  }

  async buscarPorId(id: string, funcionarioId: string): Promise<FuncionarioRubricaFixa | null> {
    const { data, error } = await this.supabase.admin
      .from('funcionario_rubricas_fixas')
      .select(COLUNAS)
      .eq('id', id)
      .eq('funcionario_id', funcionarioId)
      .maybeSingle();

    if (error) throw new InternalServerErrorException(`Falha ao buscar rubrica fixa do funcionário: ${error.message}`);
    return data ? mapear(data as LinhaFuncionarioRubricaFixa) : null;
  }

  async listarPorFuncionario(funcionarioId: string, somenteAtivas = true): Promise<FuncionarioRubricaFixa[]> {
    let query = this.supabase.admin.from('funcionario_rubricas_fixas').select(COLUNAS).eq('funcionario_id', funcionarioId);
    if (somenteAtivas) query = query.eq('ativo', true);

    const { data, error } = await query;
    if (error) throw new InternalServerErrorException(`Falha ao listar rubricas fixas do funcionário: ${error.message}`);
    return (data as LinhaFuncionarioRubricaFixa[]).map(mapear);
  }

  async marcarAtiva(id: string, ativo: boolean): Promise<void> {
    const { error } = await this.supabase.admin.from('funcionario_rubricas_fixas').update({ ativo }).eq('id', id);
    if (error) throw new InternalServerErrorException(`Falha ao atualizar status da rubrica fixa: ${error.message}`);
  }
}
