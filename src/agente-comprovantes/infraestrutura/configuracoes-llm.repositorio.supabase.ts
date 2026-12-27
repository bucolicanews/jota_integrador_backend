import { Injectable, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import { ConfiguracaoLlmEmpresa } from '../dominio/configuracao-agente-comprovantes';
import {
  ConfiguracoesLlmRepositorioPort,
  DadosAtualizarConfiguracaoLlm,
  DadosCriarConfiguracaoLlm,
  ItemReordenacao,
} from '../aplicacao/portas/configuracoes-llm-repositorio.port';

interface Linha {
  id: string;
  empresa_id: string;
  provedor_llm: ConfiguracaoLlmEmpresa['provedorLlm'];
  modelo: string | null;
  chave_api_cifrada: string;
  ordem: number;
  ativo: boolean;
  atualizado_por: string;
  atualizado_em: string;
}

const COLUNAS = 'id, empresa_id, provedor_llm, modelo, chave_api_cifrada, ordem, ativo, atualizado_por, atualizado_em';

function paraDominio(linha: Linha): ConfiguracaoLlmEmpresa {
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
export class ConfiguracoesLlmRepositorioSupabase implements ConfiguracoesLlmRepositorioPort {
  constructor(private readonly supabase: SupabaseService) {}

  async listarPorEmpresa(empresaId: string): Promise<ConfiguracaoLlmEmpresa[]> {
    const { data, error } = await this.supabase.admin.from('configuracoes_agente_llm').select(COLUNAS).eq('empresa_id', empresaId).order('ordem');
    if (error) throw new InternalServerErrorException(error.message);
    return (data as Linha[]).map(paraDominio);
  }

  async obterPorId(id: string, empresaId: string): Promise<ConfiguracaoLlmEmpresa | null> {
    const { data, error } = await this.supabase.admin.from('configuracoes_agente_llm').select(COLUNAS).eq('id', id).eq('empresa_id', empresaId).maybeSingle();
    if (error) throw new InternalServerErrorException(error.message);
    return data ? paraDominio(data as Linha) : null;
  }

  async criar(dados: DadosCriarConfiguracaoLlm): Promise<ConfiguracaoLlmEmpresa> {
    const existentes = await this.listarPorEmpresa(dados.empresaId);
    const proximaOrdem = existentes.length === 0 ? 1 : Math.max(...existentes.map((c) => c.ordem)) + 1;

    const { data, error } = await this.supabase.admin
      .from('configuracoes_agente_llm')
      .insert({
        empresa_id: dados.empresaId,
        provedor_llm: dados.provedorLlm,
        modelo: dados.modelo,
        chave_api_cifrada: dados.chaveApiCifrada,
        ordem: proximaOrdem,
        atualizado_por: dados.atualizadoPor,
      })
      .select(COLUNAS)
      .single();

    if (error) throw new InternalServerErrorException(error.message);
    return paraDominio(data as Linha);
  }

  async atualizar(id: string, empresaId: string, dados: DadosAtualizarConfiguracaoLlm): Promise<ConfiguracaoLlmEmpresa> {
    const campos: Record<string, unknown> = { atualizado_por: dados.atualizadoPor, atualizado_em: new Date().toISOString() };
    if (dados.provedorLlm !== undefined) campos.provedor_llm = dados.provedorLlm;
    if (dados.modelo !== undefined) campos.modelo = dados.modelo;
    if (dados.chaveApiCifrada !== undefined) campos.chave_api_cifrada = dados.chaveApiCifrada;
    if (dados.ativo !== undefined) campos.ativo = dados.ativo;

    const { data, error } = await this.supabase.admin.from('configuracoes_agente_llm').update(campos).eq('id', id).eq('empresa_id', empresaId).select(COLUNAS).maybeSingle();
    if (error) throw new InternalServerErrorException(error.message);
    if (!data) throw new NotFoundException('Configuração de LLM não encontrada');
    return paraDominio(data as Linha);
  }

  async remover(id: string, empresaId: string): Promise<void> {
    const { error } = await this.supabase.admin.from('configuracoes_agente_llm').delete().eq('id', id).eq('empresa_id', empresaId);
    if (error) throw new InternalServerErrorException(error.message);
  }

  async reordenar(empresaId: string, itens: ItemReordenacao[]): Promise<void> {
    // unique(empresa_id, ordem) barra um swap direto (A->2 enquanto B ainda é 2 estoura a
    // constraint na hora) -- primeiro passo joga todo mundo pra um valor negativo único
    // (nunca colide com ordem positiva existente nem entre si, já que os ordem de destino
    // são distintos), segundo passo aplica o valor final. Sem transação multi-update no
    // supabase-js, mas volume é sempre baixo (poucos provedores por empresa).
    for (const item of itens) {
      const { error } = await this.supabase.admin.from('configuracoes_agente_llm').update({ ordem: -item.ordem - 1 }).eq('id', item.id).eq('empresa_id', empresaId);
      if (error) throw new InternalServerErrorException(error.message);
    }
    for (const item of itens) {
      const { error } = await this.supabase.admin.from('configuracoes_agente_llm').update({ ordem: item.ordem }).eq('id', item.id).eq('empresa_id', empresaId);
      if (error) throw new InternalServerErrorException(error.message);
    }
  }
}
