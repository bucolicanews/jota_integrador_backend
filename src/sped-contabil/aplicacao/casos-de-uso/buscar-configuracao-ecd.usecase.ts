import { Inject, Injectable } from '@nestjs/common';
import { ConfiguracaoEcd, ECD_REPOSITORIO, EcdRepositorioPort } from '../portas/ecd-repositorio.port';

@Injectable()
export class BuscarConfiguracaoEcdUseCase {
  constructor(@Inject(ECD_REPOSITORIO) private readonly repositorio: EcdRepositorioPort) {}

  async executar(empresaId: string): Promise<ConfiguracaoEcd | null> {
    return this.repositorio.buscarConfiguracao(empresaId);
  }
}
