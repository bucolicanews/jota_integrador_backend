import { BadRequestException, Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import { TelegramVinculo, TelegramVinculosRepositorioPort } from '../aplicacao/portas/telegram-vinculos-repositorio.port';

interface Linha {
  id: string;
  empresa_id: string;
  chat_id: string | null;
  codigo_vinculo: string | null;
  codigo_expira_em: string | null;
  gerado_por: string | null;
  vinculado_em: string | null;
  criado_em: string;
}

const COLUNAS = 'id, empresa_id, chat_id, codigo_vinculo, codigo_expira_em, gerado_por, vinculado_em, criado_em';

function paraDominio(linha: Linha): TelegramVinculo {
  return {
    id: linha.id,
    empresaId: linha.empresa_id,
    chatId: linha.chat_id,
    codigoVinculo: linha.codigo_vinculo,
    codigoExpiraEm: linha.codigo_expira_em,
    geradoPor: linha.gerado_por,
    vinculadoEm: linha.vinculado_em,
    criadoEm: linha.criado_em,
  };
}

@Injectable()
export class TelegramVinculosRepositorioSupabase implements TelegramVinculosRepositorioPort {
  constructor(private readonly supabase: SupabaseService) {}

  async obterPorEmpresa(empresaId: string): Promise<TelegramVinculo | null> {
    const { data, error } = await this.supabase.admin.from('telegram_vinculos').select(COLUNAS).eq('empresa_id', empresaId).maybeSingle();
    if (error) throw new InternalServerErrorException(error.message);
    return data ? paraDominio(data as Linha) : null;
  }

  async obterPorChatId(chatId: string): Promise<TelegramVinculo | null> {
    const { data, error } = await this.supabase.admin.from('telegram_vinculos').select(COLUNAS).eq('chat_id', chatId).maybeSingle();
    if (error) throw new InternalServerErrorException(error.message);
    return data ? paraDominio(data as Linha) : null;
  }

  async gerarCodigo(empresaId: string, codigo: string, expiraEm: string, geradoPor: string): Promise<void> {
    const { error } = await this.supabase.admin
      .from('telegram_vinculos')
      .upsert({ empresa_id: empresaId, codigo_vinculo: codigo, codigo_expira_em: expiraEm, gerado_por: geradoPor }, { onConflict: 'empresa_id' });
    if (error) throw new InternalServerErrorException(error.message);
  }

  async vincularPorCodigo(codigo: string, chatId: string): Promise<TelegramVinculo> {
    const { data: existente, error: erroBusca } = await this.supabase.admin.from('telegram_vinculos').select(COLUNAS).eq('codigo_vinculo', codigo).maybeSingle();
    if (erroBusca) throw new InternalServerErrorException(erroBusca.message);
    if (!existente) throw new BadRequestException('Código de vinculação inválido');

    const linha = existente as Linha;
    if (!linha.codigo_expira_em || linha.codigo_expira_em < new Date().toISOString()) {
      throw new BadRequestException('Código de vinculação expirado -- gere um novo na tela de configurações');
    }

    const { data, error } = await this.supabase.admin
      .from('telegram_vinculos')
      .update({ chat_id: chatId, codigo_vinculo: null, codigo_expira_em: null, vinculado_em: new Date().toISOString() })
      .eq('id', linha.id)
      .select(COLUNAS)
      .single();

    if (error) throw new InternalServerErrorException(error.message);
    return paraDominio(data as Linha);
  }
}
