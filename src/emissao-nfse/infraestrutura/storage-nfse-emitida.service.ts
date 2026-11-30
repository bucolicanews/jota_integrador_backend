import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { SupabaseService } from '../../common/supabase/supabase.service';

const BUCKET = 'nfse-emitidas-xml';
const EXPIRACAO_SIGNED_URL_SEGUNDOS = 300;

/** Bucket privado -- mesmo padrão de StorageNotasServicoService, mas pro lado EMISSÃO (DPS assinado + NFS-e definitiva, nunca descartados mesmo após cancelamento -- prova/auditoria). */
@Injectable()
export class StorageNfseEmitidaService {
  constructor(private readonly supabase: SupabaseService) {}

  async armazenar(empresaId: string, sufixo: 'dps-assinado' | 'nfse', xml: string): Promise<string> {
    const ref = `${empresaId}/${randomUUID()}.${sufixo}.xml`;
    const { error } = await this.supabase.admin.storage.from(BUCKET).upload(ref, Buffer.from(xml, 'utf-8'), { contentType: 'application/xml' });
    if (error) {
      throw new InternalServerErrorException(`Falha ao gravar XML da NFS-e emitida: ${error.message}`);
    }
    return ref;
  }

  /** Leitura direta do conteúdo -- usado pelo backend pra repassar o XML da NFS-e ao gerador DANFSe, nunca pelo frontend. */
  async baixar(ref: string): Promise<string> {
    const { data, error } = await this.supabase.admin.storage.from(BUCKET).download(ref);
    if (error || !data) {
      throw new InternalServerErrorException(`Falha ao ler XML da NFS-e emitida: ${error?.message}`);
    }
    return Buffer.from(await data.arrayBuffer()).toString('utf-8');
  }

  async gerarUrlAssinada(ref: string): Promise<{ url: string; expiraEmSegundos: number }> {
    const { data, error } = await this.supabase.admin.storage.from(BUCKET).createSignedUrl(ref, EXPIRACAO_SIGNED_URL_SEGUNDOS);
    if (error || !data) {
      throw new InternalServerErrorException(`Falha ao gerar URL do XML da NFS-e emitida: ${error?.message}`);
    }
    return { url: data.signedUrl, expiraEmSegundos: EXPIRACAO_SIGNED_URL_SEGUNDOS };
  }
}
