import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { FUNCIONARIOS_REPOSITORIO, FuncionariosRepositorioPort } from '../portas/funcionarios-repositorio.port';

@Injectable()
export class DesativarFuncionarioUseCase {
  constructor(@Inject(FUNCIONARIOS_REPOSITORIO) private readonly repositorio: FuncionariosRepositorioPort) {}

  /** `ativo=false` desativa, `ativo=true` reativa -- mesmo caso de uso, só o sentido muda. */
  async executar(id: string, empresaId: string, ativo = false): Promise<void> {
    const funcionario = await this.repositorio.buscarPorId(id, empresaId);
    if (!funcionario) {
      throw new NotFoundException('Funcionário não encontrado');
    }
    return this.repositorio.marcarAtivo(id, ativo);
  }
}
