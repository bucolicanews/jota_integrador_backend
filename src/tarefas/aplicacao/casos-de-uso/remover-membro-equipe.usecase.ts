import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { AtorTarefa, usuarioPodeAgirNaTarefa } from '../../dominio/autorizacao-tarefa';
import { TAREFAS_REPOSITORIO, TarefasRepositorioPort } from '../portas/tarefas-repositorio.port';

@Injectable()
export class RemoverMembroEquipeUseCase {
  constructor(
    @Inject(TAREFAS_REPOSITORIO) private readonly repositorio: TarefasRepositorioPort,
  ) {}

  async executar(tarefaId: string, empresaId: string, usuarioId: string, ator: AtorTarefa): Promise<void> {
    const tarefa = await this.repositorio.obterPorId(tarefaId);
    if (!tarefa || tarefa.empresaId !== empresaId) {
      throw new NotFoundException('Tarefa não encontrada');
    }
    if (!usuarioPodeAgirNaTarefa(ator, tarefa)) {
      throw new ForbiddenException('Sem autoridade sobre esta tarefa');
    }
    await this.repositorio.removerMembroEquipe(tarefaId, usuarioId);
  }
}
