import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import { ConfiguracaoAgenteComprovantes } from '../dominio/configuracao-agente-comprovantes';
import { ConfiguracaoAgenteComprovantesRepositorioPort, DadosSalvarConfiguracao } from '../aplicacao/portas/configuracao-agente-comprovantes-repositorio.port';

interface Linha {
  empresa_id: string;
  provedor_llm: ConfiguracaoAgenteComprovantes['provedorLlm'];
  chave_api_cifrada: string;
  conta_caixa_banco_padrao_id: string | null;
  ativo: boolean;
  atualizado_por: string;
  atualizado_em: string;
}

const COLUNAS = 'empresa_id, provedor_llm, chave_api_cifrada, conta_caixa_banco_padrao_id, ativo, atualizado_por, atualizado_em';

function paraDominio(linha: Linha): ConfiguracaoAgenteComprovantes {
  return {
    empresaId: linha.empresa_id,
    provedorLlm: linha.provedor_llm,
    chaveApiCifrada: linha.chave_api_cifrada,
    contaCaixaBancoPadraoId: linha.conta_caixa_banco_padrao_id,
    ativo: linha.ativo,
    atualizadoPor: linha.atualizado_por,
    atualizadoEm: linha.atualizado_em,
  };
}

@Injectable()
export class ConfiguracaoAgenteComprovantesRepositorioSupabase implements ConfiguracaoAgenteComprovantesRepositorioPort {
  constructor(private readonly supabase: SupabaseService) {}

  async obterPorEmpresa(empresaId: string): Promise<ConfiguracaoAgenteComprovantes | null> {
    const { data, error } = await this.supabase.admin.from('configuracoes_agente_comprovantes').select(COLUNAS).eq('empresa_id', empresaId).maybeSingle();
    if (error) throw new InternalServerErrorException(error.message);
    return data ? paraDominio(data as Linha) : null;
  }

  async salvar(dados: DadosSalvarConfiguracao): Promise<ConfiguracaoAgenteComprovantes> {
    const { data, error } = await this.supabase.admin
      .from('configuracoes_agente_comprovantes')
      .upsert(
        {
          empresa_id: dados.empresaId,
          provedor_llm: dados.provedorLlm,
          chave_api_cifrada: dados.chaveApiCifrada,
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
