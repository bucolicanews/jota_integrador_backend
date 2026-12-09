import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { DadosAtualizarFuncionario, FUNCIONARIOS_REPOSITORIO, FuncionariosRepositorioPort } from '../portas/funcionarios-repositorio.port';

@Injectable()
export class AtualizarFuncionarioUseCase {
  constructor(@Inject(FUNCIONARIOS_REPOSITORIO) private readonly repositorio: FuncionariosRepositorioPort) {}

  async executar(id: string, empresaId: string, dados: DadosAtualizarFuncionario): Promise<void> {
    const funcionario = await this.repositorio.buscarPorId(id, empresaId);
    if (!funcionario) {
      throw new NotFoundException('Funcionário não encontrado');
    }
    if (dados.salarioBase !== undefined && dados.salarioBase <= 0) {
      throw new BadRequestException('Salário base deve ser maior que zero');
    }
    return this.repositorio.atualizar(id, dados);
  }
}
