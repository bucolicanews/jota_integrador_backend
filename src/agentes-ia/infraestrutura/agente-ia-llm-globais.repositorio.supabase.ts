import { Injectable, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import {
  AgenteIaLlmGlobaisRepositorioPort,
  ConfiguracaoLlmGlobal,
  DadosAtualizacaoConfiguracaoLlmGlobal,
  DadosNovaConfiguracaoLlmGlobal,
  ProvedorLlmAgenteIa,
} from '../aplicacao/portas/agente-ia-llm-globais-repositorio.port';

interface Linha {
  id: string;
  provedor_llm: ProvedorLlmAgenteIa;
  modelo: string | null;
  chave_api_cifrada: string;
  ordem: number;
  ativo: boolean;
  atualizado_por: string;
  atualizado_em: string;
}

const COLUNAS = 'id, provedor_llm, modelo, chave_api_cifrada, ordem, ativo, atualizado_por, atualizado_em';

function paraDominio(linha: Linha): ConfiguracaoLlmGlobal {
  return {
    id: linha.id,
    provedorLlm: linha.provedor_llm,
    modelo: linha.modelo,
    chaveApiCifrada: linha.chave_api_cifrada,
    ordem: linha.ordem,
    ativo: linha.ativo,
    atualizadoPor: linha.atualizado_por,
    atualizadoEm: linha.atualizado_em,
  };
}

@Injectable()
export class AgenteIaLlmGlobaisRepositorioSupabase implements AgenteIaLlmGlobaisRepositorioPort {
  constructor(private readonly supabase: SupabaseService) {}

  async criar(dados: DadosNovaConfiguracaoLlmGlobal): Promise<ConfiguracaoLlmGlobal> {
    const { data, error } = await this.supabase.admin
      .from('agentes_ia_configuracoes_llm_globais')
      .insert({
        provedor_llm: dados.provedorLlm,
        modelo: dados.modelo,
        chave_api_cifrada: dados.chaveApiCifrada,
        ordem: dados.ordem,
        atualizado_por: dados.atualizadoPor,
      })
      .select(COLUNAS)
      .single();

    if (error || !data) throw new InternalServerErrorException(`Falha ao criar configuração global de LLM: ${error?.message}`);
    return paraDominio(data);
  }

  async listar(): Promise<ConfiguracaoLlmGlobal[]> {
    const { data, error } = await this.supabase.admin.from('agentes_ia_configuracoes_llm_globais').select(COLUNAS).order('ordem');
    if (error) throw new InternalServerErrorException(error.message);
    return (data as Linha[]).map(paraDominio);
  }

  async listarAtivas(): Promise<ConfiguracaoLlmGlobal[]> {
    const { data, error } = await this.supabase.admin
      .from('agentes_ia_configuracoes_llm_globais')
      .select(COLUNAS)
      .eq('ativo', true)
      .order('ordem');
    if (error) throw new InternalServerErrorException(error.message);
    return (data as Linha[]).map(paraDominio);
  }

  async atualizar(id: string, dados: DadosAtualizacaoConfiguracaoLlmGlobal): Promise<ConfiguracaoLlmGlobal> {
    const campos: Record<string, unknown> = { atualizado_por: dados.atualizadoPor, atualizado_em: new Date().toISOString() };
    if (dados.modelo !== undefined) campos.modelo = dados.modelo;
    if (dados.chaveApiCifrada !== undefined) campos.chave_api_cifrada = dados.chaveApiCifrada;
    if (dados.ordem !== undefined) campos.ordem = dados.ordem;
    if (dados.ativo !== undefined) campos.ativo = dados.ativo;

    const { data, error } = await this.supabase.admin.from('agentes_ia_configuracoes_llm_globais').update(campos).eq('id', id).select(COLUNAS).maybeSingle();
    if (error) throw new InternalServerErrorException(error.message);
    if (!data) throw new NotFoundException('Configuração global de LLM não encontrada');
    return paraDominio(data);
  }

  async remover(id: string): Promise<void> {
    const { error } = await this.supabase.admin.from('agentes_ia_configuracoes_llm_globais').delete().eq('id', id);
    if (error) throw new InternalServerErrorException(error.message);
  }
}
