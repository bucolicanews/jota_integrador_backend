import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import {
  ConfiguracaoEfdIcmsIpi,
  DadosSalvarConfiguracaoEfdIcmsIpi,
  EfdIcmsIpiRepositorioPort,
  IndicadorAtividadeEfdIcmsIpi,
  IndicadorPerfilEfdIcmsIpi,
} from '../aplicacao/portas/efd-icms-ipi-repositorio.port';

interface LinhaConfig {
  empresa_id: string;
  uf: string | null;
  inscricao_estadual: string | null;
  indicador_atividade: IndicadorAtividadeEfdIcmsIpi;
  indicador_perfil: IndicadorPerfilEfdIcmsIpi;
  cod_versao_leiaute: string;
}

const COLUNAS = 'empresa_id, uf, inscricao_estadual, indicador_atividade, indicador_perfil, cod_versao_leiaute';

@Injectable()
export class EfdIcmsIpiRepositorioSupabase implements EfdIcmsIpiRepositorioPort {
  constructor(private readonly supabase: SupabaseService) {}

  async buscarConfiguracao(empresaId: string): Promise<ConfiguracaoEfdIcmsIpi | null> {
    const { data, error } = await this.supabase.admin
      .from('configuracoes_efd_icms_ipi')
      .select(COLUNAS)
      .eq('empresa_id', empresaId)
      .maybeSingle();

    if (error) throw new InternalServerErrorException(`Falha ao buscar configuração do EFD ICMS/IPI: ${error.message}`);
    if (!data) return null;
    const linha = data as LinhaConfig;
    return {
      empresaId: linha.empresa_id,
      uf: linha.uf,
      inscricaoEstadual: linha.inscricao_estadual,
      indicadorAtividade: linha.indicador_atividade,
      indicadorPerfil: linha.indicador_perfil,
      codVersaoLeiaute: linha.cod_versao_leiaute,
    };
  }

  async salvarConfiguracao(dados: DadosSalvarConfiguracaoEfdIcmsIpi): Promise<void> {
    const { error } = await this.supabase.admin.from('configuracoes_efd_icms_ipi').upsert({
      empresa_id: dados.empresaId,
      uf: dados.uf,
      inscricao_estadual: dados.inscricaoEstadual,
      indicador_atividade: dados.indicadorAtividade,
      indicador_perfil: dados.indicadorPerfil,
      cod_versao_leiaute: dados.codVersaoLeiaute,
      atualizado_por: dados.atualizadoPor,
      atualizado_em: new Date().toISOString(),
    });

    if (error) throw new InternalServerErrorException(`Falha ao salvar configuração do EFD ICMS/IPI: ${error.message}`);
  }
}
