import { Inject, Injectable } from '@nestjs/common';
import {
  MODELOS_QUADRO_TAREFAS_REPOSITORIO,
  ModeloQuadroComColunas,
  ModelosQuadroTarefasRepositorioPort,
} from '../portas/modelos-quadro-tarefas-repositorio.port';

@Injectable()
export class ObterModeloQuadroTarefasUseCase {
  constructor(@Inject(MODELOS_QUADRO_TAREFAS_REPOSITORIO) private readonly repositorio: ModelosQuadroTarefasRepositorioPort) {}

  async executar(id: string): Promise<ModeloQuadroComColunas | null> {
    return this.repositorio.obterPorId(id);
  }
}
