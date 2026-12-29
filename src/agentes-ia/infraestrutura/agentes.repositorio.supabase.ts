import { Injectable, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import { Agente, StatusAgente } from '../dominio/agente';
import { AgentesRepositorioPort, DadosAtualizacaoAgente, DadosNovoAgente } from '../aplicacao/portas/agentes-repositorio.port';

interface Linha {
  id: string;
  nome: string;
  slug: string;
  descricao: string;
  dominio: string;
  modelo_llm: string;
  system_prompt_base: string;
  status: StatusAgente;
  criado_por: string;
  criado_em: string;
  atualizado_em: string;
}

const COLUNAS = 'id, nome, slug, descricao, dominio, modelo_llm, system_prompt_base, status, criado_por, criado_em, atualizado_em';

function paraDominio(linha: Linha): Agente {
  return {
    id: linha.id,
    nome: linha.nome,
    slug: linha.slug,
    descricao: linha.descricao,
    dominio: linha.dominio,
    modeloLlm: linha.modelo_llm,
    systemPromptBase: linha.system_prompt_base,
    status: linha.status,
    criadoPor: linha.criado_por,
    criadoEm: linha.criado_em,
    atualizadoEm: linha.atualizado_em,
  };
}

@Injectable()
export class AgentesRepositorioSupabase implements AgentesRepositorioPort {
  constructor(private readonly supabase: SupabaseService) {}

  async criar(dados: DadosNovoAgente): Promise<Agente> {
    const { data, error } = await this.supabase.admin
      .from('agentes')
      .insert({
        nome: dados.nome,
        slug: dados.slug,
        descricao: dados.descricao,
        dominio: dados.dominio,
        modelo_llm: dados.modeloLlm,
        system_prompt_base: dados.systemPromptBase,
        criado_por: dados.criadoPor,
      })
      .select(COLUNAS)
      .single();

    if (error || !data) throw new InternalServerErrorException(`Falha ao criar agente: ${error?.message}`);
    return paraDominio(data);
  }

  async buscarPorId(id: string): Promise<Agente | null> {
    const { data, error } = await this.supabase.admin.from('agentes').select(COLUNAS).eq('id', id).maybeSingle();
    if (error) throw new InternalServerErrorException(error.message);
    return data ? paraDominio(data) : null;
  }

  async listar(somenteAtivos: boolean): Promise<Agente[]> {
    let query = this.supabase.admin.from('agentes').select(COLUNAS).order('nome');
    if (somenteAtivos) query = query.eq('status', 'ativo');
    const { data, error } = await query;
    if (error) throw new InternalServerErrorException(error.message);
    return (data as Linha[]).map(paraDominio);
  }

  async atualizar(id: string, dados: DadosAtualizacaoAgente): Promise<Agente> {
    const campos: Record<string, unknown> = { atualizado_em: new Date().toISOString() };
    if (dados.nome !== undefined) campos.nome = dados.nome;
    if (dados.descricao !== undefined) campos.descricao = dados.descricao;
    if (dados.dominio !== undefined) campos.dominio = dados.dominio;
    if (dados.modeloLlm !== undefined) campos.modelo_llm = dados.modeloLlm;
    if (dados.systemPromptBase !== undefined) campos.system_prompt_base = dados.systemPromptBase;
    if (dados.status !== undefined) campos.status = dados.status;

    const { data, error } = await this.supabase.admin.from('agentes').update(campos).eq('id', id).select(COLUNAS).maybeSingle();
    if (error) throw new InternalServerErrorException(error.message);
    if (!data) throw new NotFoundException('Agente não encontrado');
    return paraDominio(data);
  }
}
