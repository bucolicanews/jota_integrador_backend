import { Injectable, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import { ProvedorLlmAgenteIa } from '../aplicacao/portas/agente-ia-llm-globais-repositorio.port';
import {
  AgenteIaLlmEmpresaRepositorioPort,
  ConfiguracaoLlmEmpresaAgenteIa,
  DadosAtualizacaoConfiguracaoLlmEmpresa,
  DadosNovaConfiguracaoLlmEmpresa,
} from '../aplicacao/portas/agente-ia-llm-empresa-repositorio.port';

interface Linha {
  id: string;
  empresa_id: string;
  provedor_llm: ProvedorLlmAgenteIa;
  modelo: string | null;
  chave_api_cifrada: string;
  ordem: number;
  ativo: boolean;
  atualizado_por: string;
  atualizado_em: string;
}

const COLUNAS = 'id, empresa_id, provedor_llm, modelo, chave_api_cifrada, ordem, ativo, atualizado_por, atualizado_em';

function paraDominio(linha: Linha): ConfiguracaoLlmEmpresaAgenteIa {
  return {
    id: linha.id,
    empresaId: linha.empresa_id,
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
export class AgenteIaLlmEmpresaRepositorioSupabase implements AgenteIaLlmEmpresaRepositorioPort {
  constructor(private readonly supabase: SupabaseService) {}

  async criar(dados: DadosNovaConfiguracaoLlmEmpresa): Promise<ConfiguracaoLlmEmpresaAgenteIa> {
    const { data, error } = await this.supabase.admin
      .from('agentes_ia_configuracoes_llm_empresa')
      .insert({
        empresa_id: dados.empresaId,
        provedor_llm: dados.provedorLlm,
        modelo: dados.modelo,
        chave_api_cifrada: dados.chaveApiCifrada,
        ordem: dados.ordem,
        atualizado_por: dados.atualizadoPor,
      })
      .select(COLUNAS)
      .single();

    if (error || !data) throw new InternalServerErrorException(`Falha ao criar configuração própria de LLM: ${error?.message}`);
    return paraDominio(data);
  }

  async listarPorEmpresa(empresaId: string): Promise<ConfiguracaoLlmEmpresaAgenteIa[]> {
    const { data, error } = await this.supabase.admin.from('agentes_ia_configuracoes_llm_empresa').select(COLUNAS).eq('empresa_id', empresaId).order('ordem');
    if (error) throw new InternalServerErrorException(error.message);
    return (data as Linha[]).map(paraDominio);
  }

  async listarAtivasPorEmpresa(empresaId: string): Promise<ConfiguracaoLlmEmpresaAgenteIa[]> {
    const { data, error } = await this.supabase.admin
      .from('agentes_ia_configuracoes_llm_empresa')
      .select(COLUNAS)
      .eq('empresa_id', empresaId)
      .eq('ativo', true)
      .order('ordem');
    if (error) throw new InternalServerErrorException(error.message);
    return (data as Linha[]).map(paraDominio);
  }

  async atualizar(id: string, empresaId: string, dados: DadosAtualizacaoConfiguracaoLlmEmpresa): Promise<ConfiguracaoLlmEmpresaAgenteIa> {
    const campos: Record<string, unknown> = { atualizado_por: dados.atualizadoPor, atualizado_em: new Date().toISOString() };
    if (dados.modelo !== undefined) campos.modelo = dados.modelo;
    if (dados.chaveApiCifrada !== undefined) campos.chave_api_cifrada = dados.chaveApiCifrada;
    if (dados.ordem !== undefined) campos.ordem = dados.ordem;
    if (dados.ativo !== undefined) campos.ativo = dados.ativo;

    const { data, error } = await this.supabase.admin
      .from('agentes_ia_configuracoes_llm_empresa')
      .update(campos)
      .eq('id', id)
      .eq('empresa_id', empresaId)
      .select(COLUNAS)
      .maybeSingle();
    if (error) throw new InternalServerErrorException(error.message);
    if (!data) throw new NotFoundException('Configuração própria de LLM não encontrada');
    return paraDominio(data);
  }

  async remover(id: string, empresaId: string): Promise<void> {
    const { error } = await this.supabase.admin.from('agentes_ia_configuracoes_llm_empresa').delete().eq('id', id).eq('empresa_id', empresaId);
    if (error) throw new InternalServerErrorException(error.message);
  }
}
