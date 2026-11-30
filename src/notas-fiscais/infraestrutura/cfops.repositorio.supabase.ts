import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import { Cfop, ConfiguracaoLancamentoCfop, TipoOperacaoCfop } from '../dominio/cfop';
import { CfopsRepositorioPort, DadosSalvarConfiguracaoLancamentoCfop } from '../aplicacao/portas/cfops-repositorio.port';

interface LinhaCfop {
  codigo: string;
  descricao: string;
  tipo_operacao: TipoOperacaoCfop;
  ativo: boolean;
}

interface LinhaConfiguracaoCfop {
  empresa_id: string;
  cfop: string;
  conta_debito_id: string;
}

@Injectable()
export class CfopsRepositorioSupabase implements CfopsRepositorioPort {
  constructor(private readonly supabase: SupabaseService) {}

  async listarCatalogo(): Promise<Cfop[]> {
    const { data, error } = await this.supabase.admin.from('cfops').select('codigo, descricao, tipo_operacao, ativo').eq('ativo', true).order('codigo');

    if (error) throw new InternalServerErrorException(`Falha ao listar catálogo de CFOP: ${error.message}`);
    return (data as LinhaCfop[]).map(this.mapearCfop);
  }

  async buscarNoCatalogo(cfop: string): Promise<Cfop | null> {
    const { data, error } = await this.supabase.admin.from('cfops').select('codigo, descricao, tipo_operacao, ativo').eq('codigo', cfop).maybeSingle();

    if (error) throw new InternalServerErrorException(`Falha ao buscar CFOP no catálogo: ${error.message}`);
    return data ? this.mapearCfop(data as LinhaCfop) : null;
  }

  async listarConfiguracoesPorEmpresa(empresaId: string): Promise<ConfiguracaoLancamentoCfop[]> {
    const { data, error } = await this.supabase.admin.from('configuracoes_lancamento_cfop').select('empresa_id, cfop, conta_debito_id').eq('empresa_id', empresaId);

    if (error) throw new InternalServerErrorException(`Falha ao listar configurações de lançamento por CFOP: ${error.message}`);
    return (data as LinhaConfiguracaoCfop[]).map(this.mapearConfiguracao);
  }

  async buscarConfiguracao(empresaId: string, cfop: string): Promise<ConfiguracaoLancamentoCfop | null> {
    const { data, error } = await this.supabase.admin
      .from('configuracoes_lancamento_cfop')
      .select('empresa_id, cfop, conta_debito_id')
      .eq('empresa_id', empresaId)
      .eq('cfop', cfop)
      .maybeSingle();

    if (error) throw new InternalServerErrorException(`Falha ao buscar configuração de lançamento do CFOP: ${error.message}`);
    return data ? this.mapearConfiguracao(data as LinhaConfiguracaoCfop) : null;
  }

  async salvarConfiguracao(dados: DadosSalvarConfiguracaoLancamentoCfop): Promise<void> {
    const { error } = await this.supabase.admin.from('configuracoes_lancamento_cfop').upsert(
      {
        empresa_id: dados.empresaId,
        cfop: dados.cfop,
        conta_debito_id: dados.contaDebitoId,
        atualizado_por: dados.atualizadoPor,
        atualizado_em: new Date().toISOString(),
      },
      { onConflict: 'empresa_id,cfop' },
    );

    if (error) throw new InternalServerErrorException(`Falha ao salvar configuração de lançamento do CFOP: ${error.message}`);
  }

  private mapearCfop(linha: LinhaCfop): Cfop {
    return {
      codigo: linha.codigo,
      descricao: linha.descricao,
      tipoOperacao: linha.tipo_operacao,
      ativo: linha.ativo,
    };
  }

  private mapearConfiguracao(linha: LinhaConfiguracaoCfop): ConfiguracaoLancamentoCfop {
    return {
      empresaId: linha.empresa_id,
      cfop: linha.cfop,
      contaDebitoId: linha.conta_debito_id,
    };
  }
}
