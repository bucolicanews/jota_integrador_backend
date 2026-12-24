import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { DadosAtualizarLicenca, LICENCAS_REPOSITORIO, LicencasRepositorioPort } from '../portas/licencas-repositorio.port';

@Injectable()
export class AtualizarLicencaUseCase {
  constructor(
    @Inject(LICENCAS_REPOSITORIO) private readonly repositorio: LicencasRepositorioPort,
  ) {}

  async executar(id: string, empresaId: string, dados: DadosAtualizarLicenca): Promise<void> {
    const licenca = await this.repositorio.obterPorId(id);
    if (!licenca || licenca.empresaId !== empresaId) {
      throw new NotFoundException('Licença não encontrada');
    }
    await this.repositorio.atualizar(id, dados);
  }
}
