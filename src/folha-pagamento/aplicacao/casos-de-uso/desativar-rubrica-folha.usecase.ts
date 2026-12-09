import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { RUBRICAS_FOLHA_REPOSITORIO, RubricasFolhaRepositorioPort } from '../portas/rubricas-folha-repositorio.port';

@Injectable()
export class DesativarRubricaFolhaUseCase {
  constructor(@Inject(RUBRICAS_FOLHA_REPOSITORIO) private readonly repositorio: RubricasFolhaRepositorioPort) {}

  async executar(id: string, empresaId: string): Promise<void> {
    const rubrica = await this.repositorio.buscarPorId(id, empresaId);
    if (!rubrica) throw new NotFoundException('Rubrica não encontrada');
    return this.repositorio.marcarAtiva(id, false);
  }
}
