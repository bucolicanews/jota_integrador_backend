import { Inject, Injectable } from '@nestjs/common';
import { ConfiguracaoEfdIcmsIpi, EFD_ICMS_IPI_REPOSITORIO, EfdIcmsIpiRepositorioPort } from '../portas/efd-icms-ipi-repositorio.port';

@Injectable()
export class BuscarConfiguracaoEfdIcmsIpiUseCase {
  constructor(@Inject(EFD_ICMS_IPI_REPOSITORIO) private readonly repositorio: EfdIcmsIpiRepositorioPort) {}

  async executar(empresaId: string): Promise<ConfiguracaoEfdIcmsIpi | null> {
    return this.repositorio.buscarConfiguracao(empresaId);
  }
}
