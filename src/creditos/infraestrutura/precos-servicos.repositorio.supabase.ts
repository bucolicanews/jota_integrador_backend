import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import { PrecoServico } from '../dominio/preco-servico';
import { PrecosServicosRepositorioPort } from '../aplicacao/portas/precos-servicos-repositorio.port';

interface LinhaPrecoServico {
  id: string;
  servico_codigo: string;
  quantidade_creditos: number;
  ativo: boolean;
  atualizado_por: string | null;
  atualizado_em: string;
}

const COLUNAS_SELECT = 'id, servico_codigo, quantidade_creditos, ativo, atualizado_por, atualizado_em';

@Injectable()
export class PrecosServicosRepositorioSupabase implements PrecosServicosRepositorioPort {
  constructor(private readonly supabase: SupabaseService) {}

  async buscarPorCodigo(servicoCodigo: string): Promise<PrecoServico | null> {
    const { data, error } = await this.supabase.admin
      .from('precos_servicos')
      .select(COLUNAS_SELECT)
      .eq('servico_codigo', servicoCodigo)
      .maybeSingle();

    if (error) {
      throw new InternalServerErrorException(`Falha ao buscar preço do serviço: ${error.message}`);
    }
    return data ? this.mapear(data as LinhaPrecoServico) : null;
  }

  async definirPreco(servicoCodigo: string, quantidadeCreditos: number, atualizadoPor: string): Promise<PrecoServico> {
    const { data, error } = await this.supabase.admin
      .from('precos_servicos')
      .upsert(
        { servico_codigo: servicoCodigo, quantidade_creditos: quantidadeCreditos, atualizado_por: atualizadoPor, atualizado_em: new Date().toISOString() },
        { onConflict: 'servico_codigo' },
      )
      .select(COLUNAS_SELECT)
      .single();

    if (error || !data) {
      throw new InternalServerErrorException(`Falha ao definir preço do serviço: ${error?.message}`);
    }
    return this.mapear(data as LinhaPrecoServico);
  }

  private mapear(linha: LinhaPrecoServico): PrecoServico {
    return {
      id: linha.id,
      servicoCodigo: linha.servico_codigo,
      quantidadeCreditos: linha.quantidade_creditos,
      ativo: linha.ativo,
      atualizadoPor: linha.atualizado_por,
      atualizadoEm: linha.atualizado_em,
    };
  }
}
