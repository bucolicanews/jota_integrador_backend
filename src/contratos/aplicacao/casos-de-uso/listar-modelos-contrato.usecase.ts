import { Inject, Injectable } from '@nestjs/common';
import { StorageMarcaDaguaService } from '../../infraestrutura/storage-marca-dagua.service';
import { CONTRATOS_REPOSITORIO, ContratosRepositorioPort, ModeloContrato } from '../portas/contratos-repositorio.port';

@Injectable()
export class ListarModelosContratoUseCase {
  constructor(
    @Inject(CONTRATOS_REPOSITORIO) private readonly repositorio: ContratosRepositorioPort,
    private readonly storage: StorageMarcaDaguaService,
  ) {}

  async executar(empresaId: string): Promise<ModeloContrato[]> {
    const modelos = await this.repositorio.listarModelosPorEmpresa(empresaId);
    // Mesmo padrão de ListarUsuariosUseCase.avatarUrl -- ref cru nunca vaza pro frontend,
    // falha ao resolver um item não quebra a lista inteira (vira null nesse item).
    return Promise.all(
      modelos.map(async (modelo) => {
        if (!modelo.marcaDaguaUrl) return modelo;
        try {
          return { ...modelo, marcaDaguaUrl: await this.storage.gerarUrlAssinada(modelo.marcaDaguaUrl) };
        } catch {
          return { ...modelo, marcaDaguaUrl: null };
        }
      }),
    );
  }
}
