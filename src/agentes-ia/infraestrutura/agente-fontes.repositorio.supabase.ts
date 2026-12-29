import { Injectable, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import { AgenteFonte, StatusFonte, TipoFonte } from '../dominio/agente-fonte';
import { AgenteFontesRepositorioPort, DadosNovaFonte } from '../aplicacao/portas/agente-fontes-repositorio.port';

interface Linha {
  id: string;
  agente_id: string;
  tipo: TipoFonte;
  url: string | null;
  conteudo_ref: string | null;
  hash_conteudo: string | null;
  ultima_verificacao_em: string | null;
  ultima_mudanca_detectada_em: string | null;
  status: StatusFonte;
  aprovado_por: string | null;
  aprovado_em: string | null;
  criado_em: string;
}

const COLUNAS =
  'id, agente_id, tipo, url, conteudo_ref, hash_conteudo, ultima_verificacao_em, ultima_mudanca_detectada_em, status, aprovado_por, aprovado_em, criado_em';

function paraDominio(linha: Linha): AgenteFonte {
  return {
    id: linha.id,
    agenteId: linha.agente_id,
    tipo: linha.tipo,
    url: linha.url,
    conteudoRef: linha.conteudo_ref,
    hashConteudo: linha.hash_conteudo,
    ultimaVerificacaoEm: linha.ultima_verificacao_em,
    ultimaMudancaDetectadaEm: linha.ultima_mudanca_detectada_em,
    status: linha.status,
    aprovadoPor: linha.aprovado_por,
    aprovadoEm: linha.aprovado_em,
    criadoEm: linha.criado_em,
  };
}

@Injectable()
export class AgenteFontesRepositorioSupabase implements AgenteFontesRepositorioPort {
  constructor(private readonly supabase: SupabaseService) {}

  async criar(dados: DadosNovaFonte): Promise<AgenteFonte> {
    const { data, error } = await this.supabase.admin
      .from('agente_fontes')
      .insert({
        agente_id: dados.agenteId,
        tipo: dados.tipo,
        url: dados.url,
        conteudo_ref: dados.conteudoRef,
        status: 'pendente_revisao', // nunca nasce ativa, nem cadastrada pelo próprio SUPER_ADMIN
      })
      .select(COLUNAS)
      .single();

    if (error || !data) throw new InternalServerErrorException(`Falha ao cadastrar fonte: ${error?.message}`);
    return paraDominio(data);
  }

  async buscarPorId(id: string): Promise<AgenteFonte | null> {
    const { data, error } = await this.supabase.admin.from('agente_fontes').select(COLUNAS).eq('id', id).maybeSingle();
    if (error) throw new InternalServerErrorException(error.message);
    return data ? paraDominio(data) : null;
  }

  async listarPorAgente(agenteId: string): Promise<AgenteFonte[]> {
    const { data, error } = await this.supabase.admin.from('agente_fontes').select(COLUNAS).eq('agente_id', agenteId).order('criado_em', { ascending: false });
    if (error) throw new InternalServerErrorException(error.message);
    return (data as Linha[]).map(paraDominio);
  }

  async listarAtivasPorAgente(agenteId: string): Promise<AgenteFonte[]> {
    const { data, error } = await this.supabase.admin.from('agente_fontes').select(COLUNAS).eq('agente_id', agenteId).eq('status', 'ativo');
    if (error) throw new InternalServerErrorException(error.message);
    return (data as Linha[]).map(paraDominio);
  }

  async aprovar(id: string, aprovadoPor: string): Promise<AgenteFonte> {
    const { data, error } = await this.supabase.admin
      .from('agente_fontes')
      .update({ status: 'ativo', aprovado_por: aprovadoPor, aprovado_em: new Date().toISOString(), atualizado_em: new Date().toISOString() })
      .eq('id', id)
      .select(COLUNAS)
      .maybeSingle();

    if (error) throw new InternalServerErrorException(error.message);
    if (!data) throw new NotFoundException('Fonte não encontrada');
    return paraDominio(data);
  }

  async atualizarStatus(id: string, status: StatusFonte): Promise<AgenteFonte> {
    const { data, error } = await this.supabase.admin
      .from('agente_fontes')
      .update({ status, atualizado_em: new Date().toISOString() })
      .eq('id', id)
      .select(COLUNAS)
      .maybeSingle();

    if (error) throw new InternalServerErrorException(error.message);
    if (!data) throw new NotFoundException('Fonte não encontrada');
    return paraDominio(data);
  }

  async registrarVerificacao(id: string, hashConteudo: string, mudancaDetectada: boolean): Promise<AgenteFonte> {
    const agora = new Date().toISOString();
    const campos: Record<string, unknown> = { hash_conteudo: hashConteudo, ultima_verificacao_em: agora, atualizado_em: agora };
    // Mudança detectada numa fonte que já estava ativa derruba pra pendente_revisao -- nunca
    // deixa a versão nova valer sozinha, mesmo que a fonte já fosse confiável antes.
    if (mudancaDetectada) {
      campos.ultima_mudanca_detectada_em = agora;
      campos.status = 'pendente_revisao';
    }

    const { data, error } = await this.supabase.admin.from('agente_fontes').update(campos).eq('id', id).select(COLUNAS).maybeSingle();
    if (error) throw new InternalServerErrorException(error.message);
    if (!data) throw new NotFoundException('Fonte não encontrada');
    return paraDominio(data);
  }
}
