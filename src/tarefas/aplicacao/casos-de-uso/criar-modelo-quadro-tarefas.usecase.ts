import { Inject, Injectable } from '@nestjs/common';
import {
  DadosColunaModelo,
  MODELOS_QUADRO_TAREFAS_REPOSITORIO,
  ModeloQuadroComColunas,
  ModelosQuadroTarefasRepositorioPort,
} from '../portas/modelos-quadro-tarefas-repositorio.port';

@Injectable()
export class CriarModeloQuadroTarefasUseCase {
  constructor(@Inject(MODELOS_QUADRO_TAREFAS_REPOSITORIO) private readonly repositorio: ModelosQuadroTarefasRepositorioPort) {}

  async executar(nome: string, colunas: DadosColunaModelo[]): Promise<ModeloQuadroComColunas> {
    if (colunas.length === 0) throw new Error('O modelo precisa de pelo menos 1 coluna');
    return this.repositorio.criar(nome, colunas);
  }
}
