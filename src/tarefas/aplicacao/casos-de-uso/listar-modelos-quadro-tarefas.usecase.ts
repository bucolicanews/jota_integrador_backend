import { Inject, Injectable } from '@nestjs/common';
import {
  MODELOS_QUADRO_TAREFAS_REPOSITORIO,
  ModeloQuadroComColunas,
  ModelosQuadroTarefasRepositorioPort,
} from '../portas/modelos-quadro-tarefas-repositorio.port';

@Injectable()
export class ListarModelosQuadroTarefasUseCase {
  constructor(@Inject(MODELOS_QUADRO_TAREFAS_REPOSITORIO) private readonly repositorio: ModelosQuadroTarefasRepositorioPort) {}

  async executar(): Promise<ModeloQuadroComColunas[]> {
    return this.repositorio.listar();
  }
}
