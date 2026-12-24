import { Inject, Injectable } from '@nestjs/common';
import { AtorTarefa } from '../../dominio/autorizacao-tarefa';
import { TAREFAS_REPOSITORIO, Tarefa, TarefasRepositorioPort } from '../portas/tarefas-repositorio.port';

@Injectable()
export class ListarTarefasUseCase {
  constructor(
    @Inject(TAREFAS_REPOSITORIO) private readonly repositorio: TarefasRepositorioPort,
  ) {}

  /**
   * Dono/sistema vê todas as tarefas da empresa, como sempre foi -- precisa administrar
   * o quadro inteiro. Qualquer outro ator (operador, sistema ou customizado) só vê as
   * tarefas que estão atribuídas a ele ou em que ele está na equipe (candidato) --
   * pedido explícito do usuário 2026-12-23: tarefa some do quadro de quem não participa.
   */
  async executar(empresaId: string, ator: AtorTarefa): Promise<Tarefa[]> {
    const tarefas = await this.repositorio.listarPorEmpresa(empresaId);
    if (ator.nuncaRestringe) {
      return tarefas;
    }

    const idsDaEquipe = await this.repositorio.listarTarefaIdsDaEquipePorUsuario(empresaId, ator.id);
    return tarefas.filter((t) => t.atribuidoA === ator.id || idsDaEquipe.includes(t.id));
  }
}
