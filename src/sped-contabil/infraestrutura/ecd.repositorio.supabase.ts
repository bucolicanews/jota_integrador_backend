import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import {
  ConfiguracaoEcd,
  DadosSalvarConfiguracaoEcd,
  EcdRepositorioPort,
  IndicadorGrandePorteEcd,
  TipoEscrituracaoEcd,
} from '../aplicacao/portas/ecd-repositorio.port';

interface LinhaConfig {
  empresa_id: string;
  uf: string | null;
  inscricao_estadual: string | null;
  nire: string | null;
  natureza_juridica: string | null;
  indicador_grande_porte: IndicadorGrandePorteEcd;
  data_abertura: string | null;
  data_encerramento_exercicio_social: string;
  tipo_escrituracao: TipoEscrituracaoEcd;
}

const COLUNAS =
  'empresa_id, uf, inscricao_estadual, nire, natureza_juridica, indicador_grande_porte, data_abertura, data_encerramento_exercicio_social, tipo_escrituracao';

@Injectable()
export class EcdRepositorioSupabase implements EcdRepositorioPort {
  constructor(private readonly supabase: SupabaseService) {}

  async buscarConfiguracao(empresaId: string): Promise<ConfiguracaoEcd | null> {
    const { data, error } = await this.supabase.admin.from('configuracoes_ecd').select(COLUNAS).eq('empresa_id', empresaId).maybeSingle();

    if (error) throw new InternalServerErrorException(`Falha ao buscar configuração do ECD: ${error.message}`);
    if (!data) return null;
    const linha = data as LinhaConfig;
    return {
      empresaId: linha.empresa_id,
      uf: linha.uf,
      inscricaoEstadual: linha.inscricao_estadual,
      nire: linha.nire,
      naturezaJuridica: linha.natureza_juridica,
      indicadorGrandePorte: linha.indicador_grande_porte,
      dataAbertura: linha.data_abertura,
      dataEncerramentoExercicioSocial: linha.data_encerramento_exercicio_social,
      tipoEscrituracao: linha.tipo_escrituracao,
    };
  }

  async salvarConfiguracao(dados: DadosSalvarConfiguracaoEcd): Promise<void> {
    const { error } = await this.supabase.admin.from('configuracoes_ecd').upsert({
      empresa_id: dados.empresaId,
      uf: dados.uf,
      inscricao_estadual: dados.inscricaoEstadual,
      nire: dados.nire,
      natureza_juridica: dados.naturezaJuridica,
      indicador_grande_porte: dados.indicadorGrandePorte,
      data_abertura: dados.dataAbertura,
      data_encerramento_exercicio_social: dados.dataEncerramentoExercicioSocial,
      tipo_escrituracao: dados.tipoEscrituracao,
      atualizado_por: dados.atualizadoPor,
      atualizado_em: new Date().toISOString(),
    });

    if (error) throw new InternalServerErrorException(`Falha ao salvar configuração do ECD: ${error.message}`);
  }
}
