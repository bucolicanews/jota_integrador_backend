import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { StorageMarcaDaguaService } from '../../infraestrutura/storage-marca-dagua.service';
import { CONTRATOS_REPOSITORIO, ContratosRepositorioPort, ModeloContrato } from '../portas/contratos-repositorio.port';

const TAMANHO_MAXIMO_BYTES = 2 * 1024 * 1024; // 2MB -- marca d'água, não precisa de mais que isso
const TIPOS_ACEITOS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export interface ArquivoMarcaDagua {
  buffer: Buffer;
  mimetype: string;
  size: number;
}

/** Mesmo padrão de AtualizarAvatarProprioUseCase -- upload substitui (upsert) a marca d'água anterior do modelo. */
@Injectable()
export class AtualizarMarcaDaguaModeloUseCase {
  constructor(
    @Inject(CONTRATOS_REPOSITORIO) private readonly repositorio: ContratosRepositorioPort,
    private readonly storage: StorageMarcaDaguaService,
  ) {}

  async executar(id: string, empresaId: string, arquivo: ArquivoMarcaDagua): Promise<ModeloContrato> {
    const modelo = await this.repositorio.obterModeloPorId(id);
    if (!modelo || modelo.empresaId !== empresaId) {
      throw new NotFoundException('Modelo de contrato não encontrado');
    }
    if (arquivo.size > TAMANHO_MAXIMO_BYTES) {
      throw new BadRequestException('A imagem precisa ter no máximo 2MB');
    }
    const extensao = TIPOS_ACEITOS[arquivo.mimetype];
    if (!extensao) {
      throw new BadRequestException('Formato de imagem não aceito -- use JPG, PNG ou WEBP');
    }

    const ref = await this.storage.armazenar(empresaId, id, arquivo.buffer, arquivo.mimetype, extensao);
    await this.repositorio.atualizarMarcaDaguaRef(id, ref);

    const atualizado = await this.repositorio.obterModeloPorId(id);
    if (!atualizado) {
      throw new NotFoundException('Modelo de contrato não encontrado após atualização');
    }
    atualizado.marcaDaguaUrl = await this.storage.gerarUrlAssinada(ref);
    return atualizado;
  }
}
