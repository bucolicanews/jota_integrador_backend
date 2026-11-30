import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import {
  ConfiguracaoEfdContribuicoes,
  DadosSalvarConfiguracaoEfdContribuicoes,
  EfdContribuicoesRepositorioPort,
  IndicadorAtividadeEfd,
  RegimeApuracaoEfd,
} from '../aplicacao/portas/efd-contribuicoes-repositorio.port';

interface LinhaConfig {
  empresa_id: string;
  uf: string | null;
  inscricao_estadual: string | null;
  indicador_atividade: IndicadorAtividadeEfd;
  regime_apuracao: RegimeApuracaoEfd;
  contabilista_nome: string | null;
  contabilista_cpf: string | null;
  contabilista_crc: string | null;
  cod_versao_leiaute: string;
}

const COLUNAS =
  'empresa_id, uf, inscricao_estadual, indicador_atividade, regime_apuracao, contabilista_nome, contabilista_cpf, contabilista_crc, cod_versao_leiaute';

@Injectable()
export class EfdContribuicoesRepositorioSupabase implements EfdContribuicoesRepositorioPort {
  constructor(private readonly supabase: SupabaseService) {}

  async buscarConfiguracao(empresaId: string): Promise<ConfiguracaoEfdContribuicoes | null> {
    const { data, error } = await this.supabase.admin
      .from('configuracoes_efd_contribuicoes')
      .select(COLUNAS)
      .eq('empresa_id', empresaId)
      .maybeSingle();

    if (error) throw new InternalServerErrorException(`Falha ao buscar configuração do EFD Contribuições: ${error.message}`);
    if (!data) return null;
    const linha = data as LinhaConfig;
    return {
      empresaId: linha.empresa_id,
      uf: linha.uf,
      inscricaoEstadual: linha.inscricao_estadual,
      indicadorAtividade: linha.indicador_atividade,
      regimeApuracao: linha.regime_apuracao,
      contabilistaNome: linha.contabilista_nome,
      contabilistaCpf: linha.contabilista_cpf,
      contabilistaCrc: linha.contabilista_crc,
      codVersaoLeiaute: linha.cod_versao_leiaute,
    };
  }

  async salvarConfiguracao(dados: DadosSalvarConfiguracaoEfdContribuicoes): Promise<void> {
    const { error } = await this.supabase.admin.from('configuracoes_efd_contribuicoes').upsert({
      empresa_id: dados.empresaId,
      uf: dados.uf,
      inscricao_estadual: dados.inscricaoEstadual,
      indicador_atividade: dados.indicadorAtividade,
      regime_apuracao: dados.regimeApuracao,
      contabilista_nome: dados.contabilistaNome,
      contabilista_cpf: dados.contabilistaCpf,
      contabilista_crc: dados.contabilistaCrc,
      cod_versao_leiaute: dados.codVersaoLeiaute,
      atualizado_por: dados.atualizadoPor,
      atualizado_em: new Date().toISOString(),
    });

    if (error) throw new InternalServerErrorException(`Falha ao salvar configuração do EFD Contribuições: ${error.message}`);
  }
}
