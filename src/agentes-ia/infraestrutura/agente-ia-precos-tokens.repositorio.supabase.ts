import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import { ProvedorLlmAgenteIa } from '../aplicacao/portas/agente-ia-llm-globais-repositorio.port';
import { AgenteIaPrecosTokensRepositorioPort, DadosPrecoTokenLlm, PrecoTokenLlm } from '../aplicacao/portas/agente-ia-precos-tokens-repositorio.port';

interface Linha {
  id: string;
  provedor_llm: ProvedorLlmAgenteIa;
  modelo: string;
  creditos_por_1k_tokens_entrada: number;
  creditos_por_1k_tokens_saida: number;
  ativo: boolean;
  atualizado_por: string;
  atualizado_em: string;
}

const COLUNAS = 'id, provedor_llm, modelo, creditos_por_1k_tokens_entrada, creditos_por_1k_tokens_saida, ativo, atualizado_por, atualizado_em';

function paraDominio(linha: Linha): PrecoTokenLlm {
  return {
    id: linha.id,
    provedorLlm: linha.provedor_llm,
    modelo: linha.modelo,
    creditosPor1kTokensEntrada: Number(linha.creditos_por_1k_tokens_entrada),
    creditosPor1kTokensSaida: Number(linha.creditos_por_1k_tokens_saida),
    ativo: linha.ativo,
    atualizadoPor: linha.atualizado_por,
    atualizadoEm: linha.atualizado_em,
  };
}

@Injectable()
export class AgenteIaPrecosTokensRepositorioSupabase implements AgenteIaPrecosTokensRepositorioPort {
  constructor(private readonly supabase: SupabaseService) {}

  async listar(): Promise<PrecoTokenLlm[]> {
    const { data, error } = await this.supabase.admin.from('agentes_ia_precos_tokens').select(COLUNAS).order('provedor_llm');
    if (error) throw new InternalServerErrorException(error.message);
    return (data as Linha[]).map(paraDominio);
  }

  async obterPorProvedorModelo(provedorLlm: ProvedorLlmAgenteIa, modelo: string | null): Promise<PrecoTokenLlm | null> {
    if (!modelo) return null;
    const { data, error } = await this.supabase.admin
      .from('agentes_ia_precos_tokens')
      .select(COLUNAS)
      .eq('provedor_llm', provedorLlm)
      .eq('modelo', modelo)
      .eq('ativo', true)
      .maybeSingle();
    if (error) throw new InternalServerErrorException(error.message);
    return data ? paraDominio(data) : null;
  }

  async definir(dados: DadosPrecoTokenLlm): Promise<PrecoTokenLlm> {
    const { data, error } = await this.supabase.admin
      .from('agentes_ia_precos_tokens')
      .upsert(
        {
          provedor_llm: dados.provedorLlm,
          modelo: dados.modelo,
          creditos_por_1k_tokens_entrada: dados.creditosPor1kTokensEntrada,
          creditos_por_1k_tokens_saida: dados.creditosPor1kTokensSaida,
          atualizado_por: dados.atualizadoPor,
          atualizado_em: new Date().toISOString(),
          ativo: true,
        },
        { onConflict: 'provedor_llm,modelo' },
      )
      .select(COLUNAS)
      .single();

    if (error || !data) throw new InternalServerErrorException(`Falha ao definir preço de token: ${error?.message}`);
    return paraDominio(data);
  }

  async remover(id: string): Promise<void> {
    const { error } = await this.supabase.admin.from('agentes_ia_precos_tokens').delete().eq('id', id);
    if (error) throw new InternalServerErrorException(error.message);
  }
}
