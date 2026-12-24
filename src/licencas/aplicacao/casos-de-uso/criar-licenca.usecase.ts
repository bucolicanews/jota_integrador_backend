import { Inject, Injectable } from '@nestjs/common';
import { DadosNovaLicenca, LICENCAS_REPOSITORIO, Licenca, LicencasRepositorioPort } from '../portas/licencas-repositorio.port';

@Injectable()
export class CriarLicencaUseCase {
  constructor(
    @Inject(LICENCAS_REPOSITORIO) private readonly repositorio: LicencasRepositorioPort,
  ) {}

  async executar(dados: DadosNovaLicenca): Promise<Licenca> {
    return this.repositorio.criar(dados);
  }
}
