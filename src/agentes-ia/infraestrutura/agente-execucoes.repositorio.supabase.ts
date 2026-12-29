import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import { AgenteExecucao, StatusExecucao } from '../dominio/agente-execucao';
import { AgenteExecucoesRepositorioPort, DadosNovaExecucao } from '../aplicacao/portas/agente-execucoes-repositorio.port';

interface Linha {
  id: string;
  agente_id: string;
  usuario_solicitante_id: string;
  contador_id: string;
  empresa_id: string;
  recurso_analisado: string;
  referencia_recurso_id: string | null;
  pergunta: string;
  resposta: string | null;
  fontes_utilizadas: string[];
  dados_mascarados_hash: string | null;
  status: StatusExecucao;
  provedor_llm_usado: string | null;
  modelo_llm_usado: string | null;
  tokens_entrada: number | null;
  tokens_saida: number | null;
  creditos_debitados: number;
  usou_chave_propria: boolean;
  criado_em: string;
}

const COLUNAS =
  'id, agente_id, usuario_solicitante_id, contador_id, empresa_id, recurso_analisado, referencia_recurso_id, pergunta, resposta, fontes_utilizadas, dados_mascarados_hash, status, provedor_llm_usado, modelo_llm_usado, tokens_entrada, tokens_saida, creditos_debitados, usou_chave_propria, criado_em';

function paraDominio(linha: Linha): AgenteExecucao {
  return {
    id: linha.id,
    agenteId: linha.agente_id,
    usuarioSolicitanteId: linha.usuario_solicitante_id,
    contadorId: linha.contador_id,
    empresaId: linha.empresa_id,
    recursoAnalisado: linha.recurso_analisado,
    referenciaRecursoId: linha.referencia_recurso_id,
    pergunta: linha.pergunta,
    resposta: linha.resposta,
    fontesUtilizadas: linha.fontes_utilizadas,
    dadosMascaradosHash: linha.dados_mascarados_hash,
    status: linha.status,
    provedorLlmUsado: linha.provedor_llm_usado,
    modeloLlmUsado: linha.modelo_llm_usado,
    tokensEntrada: linha.tokens_entrada,
    tokensSaida: linha.tokens_saida,
    creditosDebitados: linha.creditos_debitados,
    usouChavePropria: linha.usou_chave_propria,
    criadoEm: linha.criado_em,
  };
}

/** Só INSERT -- tabela é imutável no banco (trigger bloqueia UPDATE/DELETE mesmo pra service role), repositório nem expõe método de alteração. */
@Injectable()
export class AgenteExecucoesRepositorioSupabase implements AgenteExecucoesRepositorioPort {
  constructor(private readonly supabase: SupabaseService) {}

  async registrar(dados: DadosNovaExecucao): Promise<AgenteExecucao> {
    const { data, error } = await this.supabase.admin
      .from('agente_execucoes')
      .insert({
        agente_id: dados.agenteId,
        usuario_solicitante_id: dados.usuarioSolicitanteId,
        contador_id: dados.contadorId,
        empresa_id: dados.empresaId,
        recurso_analisado: dados.recursoAnalisado,
        referencia_recurso_id: dados.referenciaRecursoId,
        pergunta: dados.pergunta,
        resposta: dados.resposta,
        fontes_utilizadas: dados.fontesUtilizadas,
        dados_mascarados_hash: dados.dadosMascaradosHash,
        status: dados.status,
        provedor_llm_usado: dados.provedorLlmUsado,
        modelo_llm_usado: dados.modeloLlmUsado,
        tokens_entrada: dados.tokensEntrada,
        tokens_saida: dados.tokensSaida,
        creditos_debitados: dados.creditosDebitados,
        usou_chave_propria: dados.usouChavePropria,
      })
      .select(COLUNAS)
      .single();

    if (error || !data) throw new InternalServerErrorException(`Falha ao registrar execução do agente: ${error?.message}`);
    return paraDominio(data);
  }

  async listarPorEmpresa(empresaId: string, agenteId?: string): Promise<AgenteExecucao[]> {
    let query = this.supabase.admin.from('agente_execucoes').select(COLUNAS).eq('empresa_id', empresaId).order('criado_em', { ascending: false });
    if (agenteId) query = query.eq('agente_id', agenteId);
    const { data, error } = await query;
    if (error) throw new InternalServerErrorException(error.message);
    return (data as Linha[]).map(paraDominio);
  }
}
