import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import { ConfiguracaoAgenteEmpresa } from '../dominio/configuracao-agente-comprovantes';
import { ConfiguracaoAgenteEmpresaRepositorioPort, DadosSalvarConfiguracaoEmpresa } from '../aplicacao/portas/configuracao-agente-empresa-repositorio.port';

interface Linha {
  empresa_id: string;
  conta_caixa_banco_padrao_id: string | null;
  ativo: boolean;
  atualizado_por: string;
  atualizado_em: string;
}

const COLUNAS = 'empresa_id, conta_caixa_banco_padrao_id, ativo, atualizado_por, atualizado_em';

function paraDominio(linha: Linha): ConfiguracaoAgenteEmpresa {
  return {
    empresaId: linha.empresa_id,
    contaCaixaBancoPadraoId: linha.conta_caixa_banco_padrao_id,
    ativo: linha.ativo,
    atualizadoPor: linha.atualizado_por,
    atualizadoEm: linha.atualizado_em,
  };
}

@Injectable()
export class ConfiguracaoAgenteEmpresaRepositorioSupabase implements ConfiguracaoAgenteEmpresaRepositorioPort {
  constructor(private readonly supabase: SupabaseService) {}

  async obterPorEmpresa(empresaId: string): Promise<ConfiguracaoAgenteEmpresa | null> {
    const { data, error } = await this.supabase.admin.from('configuracoes_agente_empresa').select(COLUNAS).eq('empresa_id', empresaId).maybeSingle();
    if (error) throw new InternalServerErrorException(error.message);
    return data ? paraDominio(data as Linha) : null;
  }

  async salvar(dados: DadosSalvarConfiguracaoEmpresa): Promise<ConfiguracaoAgenteEmpresa> {
    const { data, error } = await this.supabase.admin
      .from('configuracoes_agente_empresa')
      .upsert(
        {
          empresa_id: dados.empresaId,
          conta_caixa_banco_padrao_id: dados.contaCaixaBancoPadraoId,
          ativo: dados.ativo,
          atualizado_por: dados.atualizadoPor,
          atualizado_em: new Date().toISOString(),
        },
        { onConflict: 'empresa_id' },
      )
      .select(COLUNAS)
      .single();

    if (error) throw new InternalServerErrorException(error.message);
    return paraDominio(data as Linha);
  }
}
