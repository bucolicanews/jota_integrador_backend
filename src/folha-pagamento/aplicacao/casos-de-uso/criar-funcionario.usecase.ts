import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { validarCpf } from '../../dominio/funcionario';
import { DadosNovoFuncionario, FUNCIONARIOS_REPOSITORIO, Funcionario, FuncionariosRepositorioPort } from '../portas/funcionarios-repositorio.port';

@Injectable()
export class CriarFuncionarioUseCase {
  constructor(@Inject(FUNCIONARIOS_REPOSITORIO) private readonly repositorio: FuncionariosRepositorioPort) {}

  async executar(dados: DadosNovoFuncionario): Promise<Funcionario> {
    if (!validarCpf(dados.cpf)) {
      throw new BadRequestException('CPF inválido');
    }
    if (dados.salarioBase <= 0) {
      throw new BadRequestException('Salário base deve ser maior que zero');
    }
    return this.repositorio.criar(dados);
  }
}
