import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  FUNCIONARIO_RUBRICAS_FIXAS_REPOSITORIO,
  FuncionarioRubricasFixasRepositorioPort,
} from '../portas/funcionario-rubricas-fixas-repositorio.port';
import { FUNCIONARIOS_REPOSITORIO, FuncionariosRepositorioPort } from '../portas/funcionarios-repositorio.port';

@Injectable()
export class DesativarRubricaFixaFuncionarioUseCase {
  constructor(
    @Inject(FUNCIONARIO_RUBRICAS_FIXAS_REPOSITORIO) private readonly repositorio: FuncionarioRubricasFixasRepositorioPort,
    @Inject(FUNCIONARIOS_REPOSITORIO) private readonly funcionariosRepo: FuncionariosRepositorioPort,
  ) {}

  async executar(id: string, funcionarioId: string, empresaId: string): Promise<void> {
    const funcionario = await this.funcionariosRepo.buscarPorId(funcionarioId, empresaId);
    if (!funcionario) throw new NotFoundException('Funcionário não encontrado');

    const rubricaFixa = await this.repositorio.buscarPorId(id, funcionarioId);
    if (!rubricaFixa) throw new NotFoundException('Rubrica fixa não encontrada para este funcionário');

    return this.repositorio.marcarAtiva(id, false);
  }
}
