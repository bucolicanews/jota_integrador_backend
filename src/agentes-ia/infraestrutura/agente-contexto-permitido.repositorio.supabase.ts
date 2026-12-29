import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import { AgenteContextoPermitido } from '../dominio/agente-contexto-permitido';
import { AgenteContextoPermitidoRepositorioPort } from '../aplicacao/portas/agente-contexto-permitido-repositorio.port';

interface Linha {
  id: string;
  agente_id: string;
  tabela_permitida: string;
  colunas_permitidas: string[];
  criado_por: string;
  criado_em: string;
}

const COLUNAS = 'id, agente_id, tabela_permitida, colunas_permitidas, criado_por, criado_em';

function paraDominio(linha: Linha): AgenteContextoPermitido {
  return {
    id: linha.id,
    agenteId: linha.agente_id,
    tabelaPermitida: linha.tabela_permitida,
    colunasPermitidas: linha.colunas_permitidas,
    criadoPor: linha.criado_por,
    criadoEm: linha.criado_em,
  };
}

@Injectable()
export class AgenteContextoPermitidoRepositorioSupabase implements AgenteContextoPermitidoRepositorioPort {
  constructor(private readonly supabase: SupabaseService) {}

  async cadastrar(agenteId: string, tabelaPermitida: string, colunasPermitidas: string[], criadoPor: string): Promise<AgenteContextoPermitido> {
    const { data, error } = await this.supabase.admin
      .from('agente_contexto_permitido')
      .insert({ agente_id: agenteId, tabela_permitida: tabelaPermitida, colunas_permitidas: colunasPermitidas, criado_por: criadoPor })
      .select(COLUNAS)
      .single();

    // Erro de constraint/trigger do banco (ex: impedir_contexto_sensivel) chega aqui como
    // error.message -- nunca mascarar, é informação de configuração do admin, não dado de
    // usuário final (ok expor "coluna X é sensível" pra quem está cadastrando).
    if (error || !data) throw new InternalServerErrorException(`Falha ao cadastrar contexto permitido: ${error?.message}`);
    return paraDominio(data);
  }

  async listarPorAgente(agenteId: string): Promise<AgenteContextoPermitido[]> {
    const { data, error } = await this.supabase.admin.from('agente_contexto_permitido').select(COLUNAS).eq('agente_id', agenteId);
    if (error) throw new InternalServerErrorException(error.message);
    return (data as Linha[]).map(paraDominio);
  }

  async remover(id: string, agenteId: string): Promise<void> {
    const { error } = await this.supabase.admin.from('agente_contexto_permitido').delete().eq('id', id).eq('agente_id', agenteId);
    if (error) throw new InternalServerErrorException(error.message);
  }
}
