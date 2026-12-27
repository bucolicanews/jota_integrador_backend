import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import { ComprovanteRecebido } from '../dominio/comprovante-recebido';
import { ComprovantesRepositorioPort, DadosCriarComprovante, DadosExtracaoComprovante } from '../aplicacao/portas/comprovantes-repositorio.port';

interface Linha {
  id: string;
  empresa_id: string;
  canal: ComprovanteRecebido['canal'];
  telegram_chat_id: string | null;
  telegram_message_id: string | null;
  enviado_por: string | null;
  arquivo_r2_key: string;
  arquivo_mime: string;
  status: ComprovanteRecebido['status'];
  valor_extraido: number | null;
  data_extraida: string | null;
  categoria_sugerida: string | null;
  categoria_mapeada: boolean;
  confianca_extracao: number | null;
  conta_debito_id: string | null;
  conta_credito_id: string | null;
  descricao_sugerida: string | null;
  lancamento_id: string | null;
  erro_mensagem: string | null;
  confirmado_por: string | null;
  confirmado_em: string | null;
  criado_em: string;
  atualizado_em: string;
}

const COLUNAS =
  'id, empresa_id, canal, telegram_chat_id, telegram_message_id, enviado_por, arquivo_r2_key, arquivo_mime, status, valor_extraido, data_extraida, categoria_sugerida, categoria_mapeada, confianca_extracao, conta_debito_id, conta_credito_id, descricao_sugerida, lancamento_id, erro_mensagem, confirmado_por, confirmado_em, criado_em, atualizado_em';

function paraDominio(linha: Linha): ComprovanteRecebido {
  return {
    id: linha.id,
    empresaId: linha.empresa_id,
    canal: linha.canal,
    telegramChatId: linha.telegram_chat_id,
    telegramMessageId: linha.telegram_message_id,
    enviadoPor: linha.enviado_por,
    arquivoR2Key: linha.arquivo_r2_key,
    arquivoMime: linha.arquivo_mime,
    status: linha.status,
    valorExtraido: linha.valor_extraido,
    dataExtraida: linha.data_extraida,
    categoriaSugerida: linha.categoria_sugerida,
    categoriaMapeada: linha.categoria_mapeada,
    confiancaExtracao: linha.confianca_extracao,
    contaDebitoId: linha.conta_debito_id,
    contaCreditoId: linha.conta_credito_id,
    descricaoSugerida: linha.descricao_sugerida,
    lancamentoId: linha.lancamento_id,
    erroMensagem: linha.erro_mensagem,
    confirmadoPor: linha.confirmado_por,
    confirmadoEm: linha.confirmado_em,
    criadoEm: linha.criado_em,
    atualizadoEm: linha.atualizado_em,
  };
}

@Injectable()
export class ComprovantesRepositorioSupabase implements ComprovantesRepositorioPort {
  constructor(private readonly supabase: SupabaseService) {}

  async criar(dados: DadosCriarComprovante): Promise<ComprovanteRecebido> {
    const { data, error } = await this.supabase.admin
      .from('comprovantes_recebidos')
      .insert({
        empresa_id: dados.empresaId,
        canal: dados.canal,
        telegram_chat_id: dados.telegramChatId ?? null,
        telegram_message_id: dados.telegramMessageId ?? null,
        enviado_por: dados.enviadoPor ?? null,
        arquivo_r2_key: dados.arquivoR2Key,
        arquivo_mime: dados.arquivoMime,
        status: 'recebido',
      })
      .select(COLUNAS)
      .single();

    if (error) throw new InternalServerErrorException(error.message);
    return paraDominio(data as Linha);
  }

  async obterPorId(id: string): Promise<ComprovanteRecebido | null> {
    const { data, error } = await this.supabase.admin.from('comprovantes_recebidos').select(COLUNAS).eq('id', id).maybeSingle();
    if (error) throw new InternalServerErrorException(error.message);
    return data ? paraDominio(data as Linha) : null;
  }

  async listarPorEmpresa(empresaId: string): Promise<ComprovanteRecebido[]> {
    const { data, error } = await this.supabase.admin
      .from('comprovantes_recebidos')
      .select(COLUNAS)
      .eq('empresa_id', empresaId)
      .order('criado_em', { ascending: false });

    if (error) throw new InternalServerErrorException(error.message);
    return (data as Linha[]).map(paraDominio);
  }

  async marcarProcessando(id: string): Promise<void> {
    await this.atualizar(id, { status: 'processando' });
  }

  async marcarAguardandoConfirmacao(id: string, dados: DadosExtracaoComprovante): Promise<void> {
    await this.atualizar(id, {
      status: 'aguardando_confirmacao',
      valor_extraido: dados.valorExtraido,
      data_extraida: dados.dataExtraida,
      categoria_sugerida: dados.categoriaSugerida,
      categoria_mapeada: dados.categoriaMapeada,
      confianca_extracao: dados.confiancaExtracao,
      conta_debito_id: dados.contaDebitoId,
      conta_credito_id: dados.contaCreditoId,
      descricao_sugerida: dados.descricaoSugerida,
    });
  }

  async marcarErro(id: string, mensagem: string): Promise<void> {
    await this.atualizar(id, { status: 'erro', erro_mensagem: mensagem });
  }

  async marcarConfirmado(id: string, lancamentoId: string, confirmadoPor: string): Promise<void> {
    await this.atualizar(id, { status: 'confirmado', lancamento_id: lancamentoId, confirmado_por: confirmadoPor, confirmado_em: new Date().toISOString() });
  }

  async marcarRejeitado(id: string, confirmadoPor: string): Promise<void> {
    await this.atualizar(id, { status: 'rejeitado', confirmado_por: confirmadoPor, confirmado_em: new Date().toISOString() });
  }

  async reclassificar(id: string, contaDebitoId: string, categoriaSugerida: string): Promise<void> {
    await this.atualizar(id, { conta_debito_id: contaDebitoId, categoria_sugerida: categoriaSugerida, categoria_mapeada: true });
  }

  private async atualizar(id: string, campos: Record<string, unknown>): Promise<void> {
    const { error } = await this.supabase.admin.from('comprovantes_recebidos').update(campos).eq('id', id);
    if (error) throw new InternalServerErrorException(error.message);
  }
}
