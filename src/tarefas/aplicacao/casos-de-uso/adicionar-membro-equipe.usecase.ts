import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { AtorTarefa, usuarioPodeAgirNaTarefa } from '../../dominio/autorizacao-tarefa';
import { MembroEquipeTarefa, TAREFAS_REPOSITORIO, TarefasRepositorioPort } from '../portas/tarefas-repositorio.port';

@Injectable()
export class AdicionarMembroEquipeUseCase {
  constructor(
    @Inject(TAREFAS_REPOSITORIO) private readonly repositorio: TarefasRepositorioPort,
  ) {}

  async executar(tarefaId: string, empresaId: string, usuarioId: string, ator: AtorTarefa): Promise<MembroEquipeTarefa> {
    const tarefa = await this.repositorio.obterPorId(tarefaId);
    if (!tarefa || tarefa.empresaId !== empresaId) {
      throw new NotFoundException('Tarefa não encontrada');
    }
    if (!usuarioPodeAgirNaTarefa(ator, tarefa)) {
      throw new ForbiddenException('Sem autoridade sobre esta tarefa');
    }
    return this.repositorio.adicionarMembroEquipe(tarefaId, usuarioId, ator.id);
  }
}
