import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import { DistribuicaoDfeEstadoRepositorioPort, EstadoDistribuicaoDfe } from '../aplicacao/portas/distribuicao-dfe-estado-repositorio.port';

interface LinhaEstado {
  empresa_id: string;
  ult_nsu: number | string;
  max_nsu: number | string;
  ultima_consulta_em: string | null;
  bloqueado_ate: string | null;
}

function mapear(linha: LinhaEstado): EstadoDistribuicaoDfe {
  return {
    empresaId: linha.empresa_id,
    ultNsu: String(linha.ult_nsu),
    maxNsu: String(linha.max_nsu),
    ultimaConsultaEm: linha.ultima_consulta_em,
    bloqueadoAte: linha.bloqueado_ate,
  };
}

@Injectable()
export class DistribuicaoDfeEstadoRepositorioSupabase implements DistribuicaoDfeEstadoRepositorioPort {
  constructor(private readonly supabase: SupabaseService) {}

  async obter(empresaId: string): Promise<EstadoDistribuicaoDfe | null> {
    const { data, error } = await this.supabase.admin
      .from('distribuicao_dfe_estado')
      .select('empresa_id, ult_nsu, max_nsu, ultima_consulta_em, bloqueado_ate')
      .eq('empresa_id', empresaId)
      .maybeSingle();

    if (error) throw new InternalServerErrorException(`Falha ao obter estado de distribuição DFe: ${error.message}`);
    return data ? mapear(data as LinhaEstado) : null;
  }

  async reservarParaSincronizacao(empresaId: string, margemSegundos: number): Promise<EstadoDistribuicaoDfe | null> {
    const { data, error } = await this.supabase.admin.rpc('reservar_sincronizacao_distribuicao_dfe', {
      p_empresa_id: empresaId,
      p_margem_segundos: margemSegundos,
    });

    if (error) throw new InternalServerErrorException(`Falha ao reservar sincronização de distribuição DFe: ${error.message}`);
    return data ? mapear(data as LinhaEstado) : null;
  }

  async registrarLoteProcessado(empresaId: string, ultNsu: string, maxNsu: string): Promise<void> {
    const { error } = await this.supabase.admin
      .from('distribuicao_dfe_estado')
      .update({ ult_nsu: ultNsu, max_nsu: maxNsu, ultima_consulta_em: new Date().toISOString() })
      .eq('empresa_id', empresaId);

    if (error) throw new InternalServerErrorException(`Falha ao registrar lote processado da distribuição DFe: ${error.message}`);
  }

  async definirBloqueio(empresaId: string, ate: Date): Promise<void> {
    const { error } = await this.supabase.admin.from('distribuicao_dfe_estado').update({ bloqueado_ate: ate.toISOString() }).eq('empresa_id', empresaId);

    if (error) throw new InternalServerErrorException(`Falha ao definir bloqueio da distribuição DFe: ${error.message}`);
  }
}
