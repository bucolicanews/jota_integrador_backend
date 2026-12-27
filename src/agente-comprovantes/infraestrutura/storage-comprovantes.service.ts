import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { CofreCriptografiaService } from '../../common/cofre/cofre-criptografia.service';
import { R2Service } from '../../common/r2/r2.service';

/**
 * Comprovante de pagamento é dado financeiro sensível -- mesmo tratamento de documento de
 * funcionário (`ObterDocumentoFuncionarioUseCase`): cifra (AES-256-GCM) antes de subir pro
 * R2, nunca upload/download direto do browser, nunca signed URL.
 */
@Injectable()
export class StorageComprovantesService {
  constructor(
    private readonly r2: R2Service,
    private readonly cofre: CofreCriptografiaService,
  ) {}

  async enviar(empresaId: string, arquivo: Buffer): Promise<string> {
    const chave = `${empresaId}/comprovantes/${randomUUID()}.enc`;
    const envelope = this.cofre.cifrar(arquivo);
    await this.r2.enviarArquivo(chave, Buffer.from(envelope, 'utf-8'));
    return chave;
  }

  async baixar(chave: string): Promise<Buffer> {
    const bytesCifrados = await this.r2.baixarArquivo(chave);
    return this.cofre.decifrar(bytesCifrados.toString('utf-8'));
  }
}
