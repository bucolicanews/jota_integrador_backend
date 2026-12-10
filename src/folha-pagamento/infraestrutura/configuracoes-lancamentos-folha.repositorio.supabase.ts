import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import {
  ConfiguracaoLancamentosFolha,
  ConfiguracoesLancamentosFolhaRepositorioPort,
  DadosSalvarConfiguracaoLancamentosFolha,
} from '../aplicacao/portas/configuracoes-lancamentos-folha-repositorio.port';

interface LinhaConfiguracaoLancamentosFolha {
  empresa_id: string;
  conta_despesa_salario_id: string;
  conta_passivo_salario_a_pagar_id: string;
  conta_despesa_inss_id: string;
  conta_passivo_inss_id: string;
  conta_despesa_irrf_id: string | null;
  conta_passivo_irrf_id: string | null;
  conta_despesa_fgts_id: string | null;
  conta_passivo_fgts_id: string | null;
  conta_despesa_inss_patronal_id: string | null;
  conta_passivo_inss_patronal_id: string | null;
}

const COLUNAS =
  'empresa_id, conta_despesa_salario_id, conta_passivo_salario_a_pagar_id, conta_despesa_inss_id, conta_passivo_inss_id, conta_despesa_irrf_id, conta_passivo_irrf_id, conta_despesa_fgts_id, conta_passivo_fgts_id, conta_despesa_inss_patronal_id, conta_passivo_inss_patronal_id';

function mapear(linha: LinhaConfiguracaoLancamentosFolha): ConfiguracaoLancamentosFolha {
  return {
    empresaId: linha.empresa_id,
    contaDespesaSalarioId: linha.conta_despesa_salario_id,
    contaPassivoSalarioAPagarId: linha.conta_passivo_salario_a_pagar_id,
    contaDespesaInssId: linha.conta_despesa_inss_id,
    contaPassivoInssId: linha.conta_passivo_inss_id,
    contaDespesaIrrfId: linha.conta_despesa_irrf_id,
    contaPassivoIrrfId: linha.conta_passivo_irrf_id,
    contaDespesaFgtsId: linha.conta_despesa_fgts_id,
    contaPassivoFgtsId: linha.conta_passivo_fgts_id,
    contaDespesaInssPatronalId: linha.conta_despesa_inss_patronal_id,
    contaPassivoInssPatronalId: linha.conta_passivo_inss_patronal_id,
  };
}

@Injectable()
export class ConfiguracoesLancamentosFolhaRepositorioSupabase implements ConfiguracoesLancamentosFolhaRepositorioPort {
  constructor(private readonly supabase: SupabaseService) {}

  async buscarPorEmpresa(empresaId: string): Promise<ConfiguracaoLancamentosFolha | null> {
    const { data, error } = await this.supabase.admin.from('configuracoes_lancamentos_folha').select(COLUNAS).eq('empresa_id', empresaId).maybeSingle();

    if (error) throw new InternalServerErrorException(`Falha ao buscar configuração de lançamentos da folha: ${error.message}`);
    return data ? mapear(data) : null;
  }

  async salvar(dados: DadosSalvarConfiguracaoLancamentosFolha): Promise<void> {
    const { error } = await this.supabase.admin.from('configuracoes_lancamentos_folha').upsert(
      {
        empresa_id: dados.empresaId,
        conta_despesa_salario_id: dados.contaDespesaSalarioId,
        conta_passivo_salario_a_pagar_id: dados.contaPassivoSalarioAPagarId,
        conta_despesa_inss_id: dados.contaDespesaInssId,
        conta_passivo_inss_id: dados.contaPassivoInssId,
        conta_despesa_irrf_id: dados.contaDespesaIrrfId,
        conta_passivo_irrf_id: dados.contaPassivoIrrfId,
        conta_despesa_fgts_id: dados.contaDespesaFgtsId,
        conta_passivo_fgts_id: dados.contaPassivoFgtsId,
        conta_despesa_inss_patronal_id: dados.contaDespesaInssPatronalId,
        conta_passivo_inss_patronal_id: dados.contaPassivoInssPatronalId,
        atualizado_por: dados.atualizadoPor,
        atualizado_em: new Date().toISOString(),
      },
      { onConflict: 'empresa_id' },
    );

    if (error) throw new InternalServerErrorException(`Falha ao salvar configuração de lançamentos da folha: ${error.message}`);
  }
}
