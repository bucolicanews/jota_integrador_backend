import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Wrapper fino sobre o protocolo S3 do Cloudflare R2 -- sem presigned URL de propósito.
 * O conteúdo que passa por aqui (documentos de funcionário) vai sempre cifrado antes de
 * `enviarArquivo` (ver CofreCriptografiaService) -- uma URL assinada serviria o objeto
 * cifrado direto pro navegador, que não tem a chave mestra pra decifrar. Por isso upload e
 * download sempre passam pelo backend (`enviarArquivo`/`baixarArquivo`), nunca por link direto.
 *
 * Credenciais lidas sob demanda (não no construtor) -- mesmo princípio do RESEND_API_KEY
 * (.env.example): sem R2 configurado, o app sobe normal, só falha quem tentar anexar/baixar
 * documento de funcionário, não trava a aplicação inteira pra quem não usa esse módulo.
 */
@Injectable()
export class R2Service {
  private cliente: S3Client | null = null;
  private bucket: string | null = null;

  constructor(private readonly config: ConfigService) {}

  private obterCliente(): { cliente: S3Client; bucket: string } {
    if (!this.cliente || !this.bucket) {
      const endpoint = this.config.get<string>('R2_ENDPOINT');
      const bucket = this.config.get<string>('R2_BUCKET');
      const accessKeyId = this.config.get<string>('R2_ACCESS_KEY_ID');
      const secretAccessKey = this.config.get<string>('R2_SECRET_ACCESS_KEY');
      if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) {
        throw new InternalServerErrorException('Cloudflare R2 não configurado -- defina R2_ENDPOINT/R2_BUCKET/R2_ACCESS_KEY_ID/R2_SECRET_ACCESS_KEY');
      }
      this.bucket = bucket;
      this.cliente = new S3Client({
        region: 'auto',
        endpoint,
        forcePathStyle: true,
        credentials: { accessKeyId, secretAccessKey },
      });
    }
    return { cliente: this.cliente, bucket: this.bucket };
  }

  async enviarArquivo(key: string, conteudo: Buffer): Promise<void> {
    const { cliente, bucket } = this.obterCliente();
    try {
      await cliente.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: conteudo }));
    } catch (erro) {
      throw new InternalServerErrorException(`Falha ao enviar arquivo pro R2: ${(erro as Error).message}`);
    }
  }

  async baixarArquivo(key: string): Promise<Buffer> {
    const { cliente, bucket } = this.obterCliente();
    try {
      const resultado = await cliente.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      const bytes = await resultado.Body?.transformToByteArray();
      if (!bytes) throw new Error('Objeto sem conteúdo');
      return Buffer.from(bytes);
    } catch (erro) {
      throw new InternalServerErrorException(`Falha ao baixar arquivo do R2: ${(erro as Error).message}`);
    }
  }
}
