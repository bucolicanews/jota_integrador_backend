import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { AtorTarefa, usuarioPodeAgirNaTarefa } from '../../dominio/autorizacao-tarefa';
import { StorageTarefasAnexosService } from '../../infraestrutura/storage-tarefas-anexos.service';
import { AnexoTarefa, TAREFAS_REPOSITORIO, TarefasRepositorioPort } from '../portas/tarefas-repositorio.port';

@Injectable()
export class AdicionarAnexoTarefaUseCase {
  constructor(
    @Inject(TAREFAS_REPOSITORIO) private readonly repositorio: TarefasRepositorioPort,
    private readonly storage: StorageTarefasAnexosService,
  ) {}

  async executar(
    tarefaId: string,
    empresaId: string,
    arquivo: { nomeOriginal: string; buffer: Buffer; contentType: string },
    ator: AtorTarefa,
  ): Promise<AnexoTarefa> {
    const tarefa = await this.repositorio.obterPorId(tarefaId);
    if (!tarefa || tarefa.empresaId !== empresaId) {
      throw new NotFoundException('Tarefa não encontrada');
    }
    if (!usuarioPodeAgirNaTarefa(ator, tarefa)) {
      throw new ForbiddenException('Sem autoridade sobre esta tarefa');
    }

    const ref = await this.storage.armazenar(empresaId, tarefaId, arquivo.nomeOriginal, arquivo.buffer, arquivo.contentType);
    return this.repositorio.adicionarAnexo(tarefaId, arquivo.nomeOriginal, ref, ator.id);
  }
}
