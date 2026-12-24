import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import {
  DadosColunaModelo,
  ModeloColuna,
  ModeloQuadroComColunas,
  ModelosQuadroTarefasRepositorioPort,
} from '../aplicacao/portas/modelos-quadro-tarefas-repositorio.port';

interface LinhaModelo {
  id: string;
  nome: string;
  criado_em: string;
}

interface LinhaModeloColuna {
  id: string;
  nome: string;
  ordem: number;
  eh_final: boolean;
}

const COLUNAS_MODELO = 'id, nome, criado_em';
const COLUNAS_MODELO_COLUNA = 'id, nome, ordem, eh_final';

@Injectable()
export class ModelosQuadroTarefasRepositorioSupabase implements ModelosQuadroTarefasRepositorioPort {
  constructor(private readonly supabase: SupabaseService) {}

  async listar(): Promise<ModeloQuadroComColunas[]> {
    const { data, error } = await this.supabase.admin.from('modelos_quadro_tarefas').select(COLUNAS_MODELO).order('criado_em');
    if (error) throw new InternalServerErrorException(`Falha ao listar modelos de quadro: ${error.message}`);
    return this.comColunas((data as LinhaModelo[]) ?? []);
  }

  async obterPorId(id: string): Promise<ModeloQuadroComColunas | null> {
    const { data, error } = await this.supabase.admin.from('modelos_quadro_tarefas').select(COLUNAS_MODELO).eq('id', id).maybeSingle();
    if (error) throw new InternalServerErrorException(`Falha ao buscar modelo de quadro: ${error.message}`);
    if (!data) return null;
    const [modelo] = await this.comColunas([data as LinhaModelo]);
    return modelo;
  }

  async criar(nome: string, colunas: DadosColunaModelo[]): Promise<ModeloQuadroComColunas> {
    const { data, error } = await this.supabase.admin.from('modelos_quadro_tarefas').insert({ nome }).select(COLUNAS_MODELO).single();
    if (error) throw new InternalServerErrorException(`Falha ao criar modelo de quadro: ${error.message}`);
    const modeloId = (data as LinhaModelo).id;
    await this.inserirColunas(modeloId, colunas);
    return (await this.obterPorId(modeloId))!;
  }

  async atualizar(id: string, nome: string, colunas: DadosColunaModelo[]): Promise<void> {
    const { error: erroNome } = await this.supabase.admin.from('modelos_quadro_tarefas').update({ nome }).eq('id', id);
    if (erroNome) throw new InternalServerErrorException(`Falha ao renomear modelo de quadro: ${erroNome.message}`);

    const { error: erroExcluir } = await this.supabase.admin.from('modelos_colunas_tarefas').delete().eq('modelo_id', id);
    if (erroExcluir) throw new InternalServerErrorException(`Falha ao substituir colunas do modelo: ${erroExcluir.message}`);

    await this.inserirColunas(id, colunas);
  }

  async excluir(id: string): Promise<void> {
    const { error } = await this.supabase.admin.from('modelos_quadro_tarefas').delete().eq('id', id);
    if (error) throw new InternalServerErrorException(`Falha ao excluir modelo de quadro: ${error.message}`);
  }

  private async inserirColunas(modeloId: string, colunas: DadosColunaModelo[]): Promise<void> {
    if (colunas.length === 0) return;
    const linhas = colunas.map((coluna, ordem) => ({ modelo_id: modeloId, nome: coluna.nome, ordem, eh_final: coluna.ehFinal }));
    const { error } = await this.supabase.admin.from('modelos_colunas_tarefas').insert(linhas);
    if (error) throw new InternalServerErrorException(`Falha ao criar colunas do modelo: ${error.message}`);
  }

  private async comColunas(linhas: LinhaModelo[]): Promise<ModeloQuadroComColunas[]> {
    return Promise.all(
      linhas.map(async (linha) => ({
        id: linha.id,
        nome: linha.nome,
        criadoEm: linha.criado_em,
        colunas: await this.listarColunas(linha.id),
      })),
    );
  }

  private async listarColunas(modeloId: string): Promise<ModeloColuna[]> {
    const { data, error } = await this.supabase.admin
      .from('modelos_colunas_tarefas')
      .select(COLUNAS_MODELO_COLUNA)
      .eq('modelo_id', modeloId)
      .order('ordem');
    if (error) throw new InternalServerErrorException(`Falha ao listar colunas do modelo: ${error.message}`);
    return (data as LinhaModeloColuna[]).map((linha) => ({ id: linha.id, nome: linha.nome, ordem: linha.ordem, ehFinal: linha.eh_final }));
  }
}
