import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import { HistoricoConsultasServicoPort, RegistroHistoricoConsulta } from '../aplicacao/portas/historico-consultas-servico.port';

interface LinhaHistoricoConsulta {
  id: string;
  id_servico: string;
  resultado: Record<string, unknown>;
  criado_em: string;
}

const COLUNAS = 'id, id_servico, resultado, criado_em';

@Injectable()
export class HistoricoConsultasServicoRepositorioSupabase implements HistoricoConsultasServicoPort {
  constructor(private readonly supabase: SupabaseService) {}

  async salvar(empresaId: string, idServico: string, resultado: Record<string, unknown>): Promise<RegistroHistoricoConsulta> {
    const { data, error } = await this.supabase.admin
      .from('historico_consultas_servico')
      .insert({ empresa_id: empresaId, id_servico: idServico, resultado })
      .select(COLUNAS)
      .single();
    if (error) throw new InternalServerErrorException(`Falha ao salvar histórico de consulta: ${error.message}`);
    return this.mapear(data as LinhaHistoricoConsulta);
  }

  async listar(empresaId: string, idServico: string): Promise<RegistroHistoricoConsulta[]> {
    const { data, error } = await this.supabase.admin
      .from('historico_consultas_servico')
      .select(COLUNAS)
      .eq('empresa_id', empresaId)
      .eq('id_servico', idServico)
      .order('criado_em', { ascending: false });
    if (error) throw new InternalServerErrorException(`Falha ao listar histórico de consulta: ${error.message}`);
    return (data as LinhaHistoricoConsulta[]).map((linha) => this.mapear(linha));
  }

  private mapear(linha: LinhaHistoricoConsulta): RegistroHistoricoConsulta {
    return { id: linha.id, idServico: linha.id_servico, resultado: linha.resultado, criadoEm: linha.criado_em };
  }
}
