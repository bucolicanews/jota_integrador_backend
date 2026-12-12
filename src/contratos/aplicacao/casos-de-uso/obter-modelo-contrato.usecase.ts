import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { StorageMarcaDaguaService } from '../../infraestrutura/storage-marca-dagua.service';
import { CONTRATOS_REPOSITORIO, ContratosRepositorioPort, ModeloContrato } from '../portas/contratos-repositorio.port';

@Injectable()
export class ObterModeloContratoUseCase {
  constructor(
    @Inject(CONTRATOS_REPOSITORIO) private readonly repositorio: ContratosRepositorioPort,
    private readonly storage: StorageMarcaDaguaService,
  ) {}

  async executar(id: string, empresaId: string): Promise<ModeloContrato> {
    const modelo = await this.repositorio.obterModeloPorId(id);
    if (!modelo || modelo.empresaId !== empresaId) {
      throw new NotFoundException('Modelo de contrato não encontrado');
    }
    // `marcaDaguaUrl` chega da base como o ref cru (path no bucket) -- resolve pra signed
    // URL aqui, nunca expor o ref direto pro frontend (ver ObterPerfilUseCase.avatarUrl).
    if (modelo.marcaDaguaUrl) {
      modelo.marcaDaguaUrl = await this.storage.gerarUrlAssinada(modelo.marcaDaguaUrl);
    }
    return modelo;
  }
}
