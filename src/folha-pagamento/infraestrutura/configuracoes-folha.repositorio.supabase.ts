import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import {
  ConfiguracaoFolhaPagamento,
  ConfiguracoesFolhaRepositorioPort,
  DadosSalvarConfiguracaoFolha,
} from '../aplicacao/portas/configuracoes-folha-repositorio.port';

const COLUNAS = 'empresa_id, rat_aliquota_percentual, fap_ajuste, terceiros_percentual, anexo_simples_nacional, percentual_hora_extra';

@Injectable()
export class ConfiguracoesFolhaRepositorioSupabase implements ConfiguracoesFolhaRepositorioPort {
  constructor(private readonly supabase: SupabaseService) {}

  async buscarPorEmpresa(empresaId: string): Promise<ConfiguracaoFolhaPagamento | null> {
    const { data, error } = await this.supabase.admin.from('configuracoes_folha_pagamento').select(COLUNAS).eq('empresa_id', empresaId).maybeSingle();

    if (error) throw new InternalServerErrorException(`Falha ao buscar configuração da folha: ${error.message}`);
    if (!data) return null;
    return {
      empresaId: data.empresa_id,
      ratAliquotaPercentual: data.rat_aliquota_percentual,
      fapAjuste: data.fap_ajuste,
      terceirosPercentual: data.terceiros_percentual,
      anexoSimplesNacional: data.anexo_simples_nacional,
      percentualHoraExtra: data.percentual_hora_extra,
    };
  }

  async salvar(dados: DadosSalvarConfiguracaoFolha): Promise<void> {
    const { error } = await this.supabase.admin.from('configuracoes_folha_pagamento').upsert(
      {
        empresa_id: dados.empresaId,
        rat_aliquota_percentual: dados.ratAliquotaPercentual,
        fap_ajuste: dados.fapAjuste,
        terceiros_percentual: dados.terceirosPercentual,
        anexo_simples_nacional: dados.anexoSimplesNacional,
        percentual_hora_extra: dados.percentualHoraExtra,
        atualizado_por: dados.atualizadoPor,
        atualizado_em: new Date().toISOString(),
      },
      { onConflict: 'empresa_id' },
    );

    if (error) throw new InternalServerErrorException(`Falha ao salvar configuração da folha: ${error.message}`);
  }
}
