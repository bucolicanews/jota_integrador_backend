import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { SupabaseService } from '../../common/supabase/supabase.service';

const BUCKET = 'historico-consultas-servico';
const EXPIRACAO_SIGNED_URL_SEGUNDOS = 300;

/**
 * Bucket privado dos PDFs do histórico de consultas avançadas (CONSULTIMADECREC14 e
 * COMPARRECADACAO72, hoje os únicos serviços de gap que devolvem PDF) -- mesmo padrão
 * de StorageCcmeiService/StorageDasService: nunca base64 na tabela, nunca signed URL
 * persistida (expira em 300s), sempre regenerada na leitura.
 */
@Injectable()
export class StorageHistoricoConsultasService {
  constructor(private readonly supabase: SupabaseService) {}

  async armazenar(empresaId: string, idServico: string, pdfBase64: string): Promise<string> {
    const ref = `${empresaId}/${idServico}/${randomUUID()}.pdf`;
    const conteudo = Buffer.from(pdfBase64, 'base64');
    const { error } = await this.supabase.admin.storage.from(BUCKET).upload(ref, conteudo, { contentType: 'application/pdf' });
    if (error) {
      throw new InternalServerErrorException(`Falha ao gravar PDF do histórico: ${error.message}`);
    }
    return ref;
  }

  async gerarUrlAssinada(ref: string): Promise<{ url: string; expiraEmSegundos: number }> {
    const { data, error } = await this.supabase.admin.storage.from(BUCKET).createSignedUrl(ref, EXPIRACAO_SIGNED_URL_SEGUNDOS);
    if (error || !data) {
      throw new InternalServerErrorException(`Falha ao gerar URL do histórico: ${error?.message}`);
    }
    return { url: data.signedUrl, expiraEmSegundos: EXPIRACAO_SIGNED_URL_SEGUNDOS };
  }

  /** Resolve todo campo "*Ref" (string) de um resultado persistido pra "*Url" (signed URL fresca) -- nunca persiste a URL em si. */
  async resolverRefs(resultado: Record<string, unknown>): Promise<Record<string, unknown>> {
    const resolvido: Record<string, unknown> = {};
    for (const [chave, valor] of Object.entries(resultado)) {
      if (chave.endsWith('Ref') && typeof valor === 'string') {
        const { url } = await this.gerarUrlAssinada(valor);
        resolvido[`${chave.slice(0, -3)}Url`] = url;
      } else {
        resolvido[chave] = valor;
      }
    }
    return resolvido;
  }
}
