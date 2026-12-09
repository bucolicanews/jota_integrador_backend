import { Inject, Injectable } from '@nestjs/common';
import { RUBRICAS_FOLHA_REPOSITORIO, RubricaFolha, RubricasFolhaRepositorioPort } from '../portas/rubricas-folha-repositorio.port';

@Injectable()
export class ListarRubricasFolhaUseCase {
  constructor(@Inject(RUBRICAS_FOLHA_REPOSITORIO) private readonly repositorio: RubricasFolhaRepositorioPort) {}

  async executar(empresaId: string, somenteAtivas?: boolean): Promise<RubricaFolha[]> {
    return this.repositorio.listarPorEmpresa(empresaId, somenteAtivas);
  }
}
