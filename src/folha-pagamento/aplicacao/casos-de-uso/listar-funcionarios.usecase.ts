import { Inject, Injectable } from '@nestjs/common';
import { FUNCIONARIOS_REPOSITORIO, Funcionario, FuncionariosRepositorioPort } from '../portas/funcionarios-repositorio.port';

@Injectable()
export class ListarFuncionariosUseCase {
  constructor(@Inject(FUNCIONARIOS_REPOSITORIO) private readonly repositorio: FuncionariosRepositorioPort) {}

  async executar(empresaId: string, somenteAtivos?: boolean): Promise<Funcionario[]> {
    return this.repositorio.listarPorEmpresa(empresaId, somenteAtivos);
  }
}
