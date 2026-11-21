import { ConflictException, Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import { DadosNovaSerie, SerieNumeracao } from '../dominio/serie-numeracao';
import { SeriesNumeracaoRepositorioPort } from '../aplicacao/portas/series-numeracao-repositorio.port';

interface LinhaSerieNumeracao {
  id: string;
  empresa_id: string;
  serie: string;
  proximo_numero: number;
  ativo: boolean;
  criado_em: string;
}

const COLUNAS_SELECT = 'id, empresa_id, serie, proximo_numero, ativo, criado_em';

@Injectable()
export class SeriesNumeracaoRepositorioSupabase implements SeriesNumeracaoRepositorioPort {
  constructor(private readonly supabase: SupabaseService) {}

  async criar(dados: DadosNovaSerie): Promise<SerieNumeracao> {
    const { data, error } = await this.supabase.admin
      .from('series_rps_dps')
      .insert({ empresa_id: dados.empresaId, serie: dados.serie })
      .select(COLUNAS_SELECT)
      .single();

    if (error || !data) {
      // 23505 = unique index (empresa_id, serie) -- série já existe pra esta empresa.
      if (error?.code === '23505') {
        throw new ConflictException(`Série "${dados.serie}" já existe pra esta empresa`);
      }
      throw new InternalServerErrorException(`Falha ao criar série: ${error?.message}`);
    }
    return this.mapear(data as LinhaSerieNumeracao);
  }

  async listarPorEmpresa(empresaId: string): Promise<SerieNumeracao[]> {
    const { data, error } = await this.supabase.admin
      .from('series_rps_dps')
      .select(COLUNAS_SELECT)
      .eq('empresa_id', empresaId)
      .order('criado_em', { ascending: true });

    if (error) {
      throw new InternalServerErrorException(`Falha ao listar séries: ${error.message}`);
    }
    return (data as LinhaSerieNumeracao[]).map((linha) => this.mapear(linha));
  }

  async obterProximoNumero(empresaId: string, serie: string): Promise<number> {
    const { data, error } = await this.supabase.admin.rpc('obter_proximo_numero_rps', {
      p_empresa_id: empresaId,
      p_serie: serie,
    });

    if (error) {
      if (error.message.includes('não encontrada ou inativa')) {
        throw new ConflictException(error.message);
      }
      throw new InternalServerErrorException(`Falha ao reservar número de RPS: ${error.message}`);
    }
    return data as number;
  }

  private mapear(linha: LinhaSerieNumeracao): SerieNumeracao {
    return {
      id: linha.id,
      empresaId: linha.empresa_id,
      serie: linha.serie,
      proximoNumero: linha.proximo_numero,
      ativo: linha.ativo,
      criadoEm: linha.criado_em,
    };
  }
}
