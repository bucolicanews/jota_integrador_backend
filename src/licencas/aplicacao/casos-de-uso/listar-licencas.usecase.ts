import { Inject, Injectable } from '@nestjs/common';
import { LICENCAS_REPOSITORIO, Licenca, LicencasRepositorioPort } from '../portas/licencas-repositorio.port';

@Injectable()
export class ListarLicencasUseCase {
  constructor(
    @Inject(LICENCAS_REPOSITORIO) private readonly repositorio: LicencasRepositorioPort,
  ) {}

  async executar(empresaId: string): Promise<Licenca[]> {
    return this.repositorio.listarPorEmpresa(empresaId);
  }
}
