import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  FUNCIONARIO_RUBRICAS_FIXAS_REPOSITORIO,
  FuncionarioRubricaFixa,
  FuncionarioRubricasFixasRepositorioPort,
} from '../portas/funcionario-rubricas-fixas-repositorio.port';
import { FUNCIONARIOS_REPOSITORIO, FuncionariosRepositorioPort } from '../portas/funcionarios-repositorio.port';

@Injectable()
export class ListarRubricasFixasFuncionarioUseCase {
  constructor(
    @Inject(FUNCIONARIO_RUBRICAS_FIXAS_REPOSITORIO) private readonly repositorio: FuncionarioRubricasFixasRepositorioPort,
    @Inject(FUNCIONARIOS_REPOSITORIO) private readonly funcionariosRepo: FuncionariosRepositorioPort,
  ) {}

  async executar(funcionarioId: string, empresaId: string, somenteAtivas?: boolean): Promise<FuncionarioRubricaFixa[]> {
    const funcionario = await this.funcionariosRepo.buscarPorId(funcionarioId, empresaId);
    if (!funcionario) throw new NotFoundException('Funcionário não encontrado');

    return this.repositorio.listarPorFuncionario(funcionarioId, somenteAtivas);
  }
}
