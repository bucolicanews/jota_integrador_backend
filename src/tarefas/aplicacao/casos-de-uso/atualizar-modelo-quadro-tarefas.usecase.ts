import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  DadosColunaModelo,
  MODELOS_QUADRO_TAREFAS_REPOSITORIO,
  ModelosQuadroTarefasRepositorioPort,
} from '../portas/modelos-quadro-tarefas-repositorio.port';

@Injectable()
export class AtualizarModeloQuadroTarefasUseCase {
  constructor(@Inject(MODELOS_QUADRO_TAREFAS_REPOSITORIO) private readonly repositorio: ModelosQuadroTarefasRepositorioPort) {}

  async executar(id: string, nome: string, colunas: DadosColunaModelo[]): Promise<void> {
    if (colunas.length === 0) throw new Error('O modelo precisa de pelo menos 1 coluna');
    const modelo = await this.repositorio.obterPorId(id);
    if (!modelo) throw new NotFoundException('Modelo de quadro não encontrado');
    await this.repositorio.atualizar(id, nome, colunas);
  }
}
