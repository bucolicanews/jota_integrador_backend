import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';

const BUCKET = 'marca-dagua-contratos';
const EXPIRACAO_SIGNED_URL_SEGUNDOS = 3600;

/**
 * Bucket privado -- mirror de StorageAvataresService. Mesmo caminho pro mesmo modelo
 * (upsert) de propósito: trocar a marca d'água nunca deixa arquivo órfão, sempre sobrescreve.
 */
@Injectable()
export class StorageMarcaDaguaService {
  constructor(private readonly supabase: SupabaseService) {}

  async armazenar(empresaId: string, modeloId: string, conteudo: Buffer, contentType: string, extensao: string): Promise<string> {
    const ref = `${empresaId}/${modeloId}/marca-dagua.${extensao}`;
    const { error } = await this.supabase.admin.storage.from(BUCKET).upload(ref, conteudo, { contentType, upsert: true });
    if (error) {
      throw new InternalServerErrorException(`Falha ao gravar marca d'água: ${error.message}`);
    }
    return ref;
  }

  async remover(ref: string): Promise<void> {
    await this.supabase.admin.storage.from(BUCKET).remove([ref]);
  }

  async gerarUrlAssinada(ref: string): Promise<string> {
    const { data, error } = await this.supabase.admin.storage.from(BUCKET).createSignedUrl(ref, EXPIRACAO_SIGNED_URL_SEGUNDOS);
    if (error || !data) {
      throw new InternalServerErrorException(`Falha ao gerar URL da marca d'água: ${error?.message}`);
    }
    return data.signedUrl;
  }
}
