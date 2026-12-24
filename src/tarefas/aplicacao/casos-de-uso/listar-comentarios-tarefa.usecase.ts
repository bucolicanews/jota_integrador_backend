import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { AtorTarefa, usuarioPodeVerTarefa } from '../../dominio/autorizacao-tarefa';
import { ComentarioTarefa, TAREFAS_REPOSITORIO, TarefasRepositorioPort } from '../portas/tarefas-repositorio.port';

@Injectable()
export class ListarComentariosTarefaUseCase {
  constructor(
    @Inject(TAREFAS_REPOSITORIO) private readonly repositorio: TarefasRepositorioPort,
  ) {}

  async executar(tarefaId: string, empresaId: string, ator: AtorTarefa): Promise<ComentarioTarefa[]> {
    const tarefa = await this.repositorio.obterPorId(tarefaId);
    if (!tarefa || tarefa.empresaId !== empresaId) {
      throw new NotFoundException('Tarefa não encontrada');
    }
    const estaNaEquipe = (await this.repositorio.listarEquipe(tarefaId)).some((m) => m.usuarioId === ator.id);
    if (!usuarioPodeVerTarefa(ator, tarefa, estaNaEquipe)) {
      throw new NotFoundException('Tarefa não encontrada');
    }
    return this.repositorio.listarComentarios(tarefaId);
  }
}
