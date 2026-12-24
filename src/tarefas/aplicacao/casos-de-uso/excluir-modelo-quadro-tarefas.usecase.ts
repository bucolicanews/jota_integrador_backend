import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { MODELOS_QUADRO_TAREFAS_REPOSITORIO, ModelosQuadroTarefasRepositorioPort } from '../portas/modelos-quadro-tarefas-repositorio.port';

@Injectable()
export class ExcluirModeloQuadroTarefasUseCase {
  constructor(@Inject(MODELOS_QUADRO_TAREFAS_REPOSITORIO) private readonly repositorio: ModelosQuadroTarefasRepositorioPort) {}

  async executar(id: string): Promise<void> {
    const modelo = await this.repositorio.obterPorId(id);
    if (!modelo) throw new NotFoundException('Modelo de quadro não encontrado');
    await this.repositorio.excluir(id);
  }
}
