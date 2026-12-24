import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { GeracaoLicenca, LICENCAS_REPOSITORIO, LicencasRepositorioPort } from '../portas/licencas-repositorio.port';

@Injectable()
export class ListarGeracoesLicencaUseCase {
  constructor(
    @Inject(LICENCAS_REPOSITORIO) private readonly repositorio: LicencasRepositorioPort,
  ) {}

  async executar(licencaId: string, empresaId: string): Promise<GeracaoLicenca[]> {
    const licenca = await this.repositorio.obterPorId(licencaId);
    if (!licenca || licenca.empresaId !== empresaId) {
      throw new NotFoundException('Licença não encontrada');
    }
    return this.repositorio.listarGeracoes(licencaId);
  }
}
