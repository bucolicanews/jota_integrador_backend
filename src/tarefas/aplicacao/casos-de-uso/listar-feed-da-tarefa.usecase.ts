import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { AtorTarefa, usuarioPodeVerTarefa } from '../../dominio/autorizacao-tarefa';
import { EventoFeedTarefas, TAREFAS_REPOSITORIO, TarefasRepositorioPort } from '../portas/tarefas-repositorio.port';

/** Timeline única de UMA tarefa: comentário + movimentação de coluna + anexo + atribuição, mais recente primeiro -- mesma lógica de ListarFeedTarefasUseCase, só escopada à tarefa em vez da empresa inteira (painel de detalhe). */
@Injectable()
export class ListarFeedDaTarefaUseCase {
  constructor(
    @Inject(TAREFAS_REPOSITORIO) private readonly repositorio: TarefasRepositorioPort,
  ) {}

  async executar(tarefaId: string, empresaId: string, ator: AtorTarefa): Promise<EventoFeedTarefas[]> {
    // Mesma checagem de ListarHistoricoTarefaUseCase/ListarComentariosTarefaUseCase --
    // `exigirPosseIsolada` no controller só valida posse da EMPRESA, nunca que a
    // tarefa pedida pertence a ela (sem isso, usuário de uma empresa veria o feed de
    // uma tarefa de outra empresa só trocando o :id da URL).
    const tarefa = await this.repositorio.obterPorId(tarefaId);
    if (!tarefa || tarefa.empresaId !== empresaId) {
      throw new NotFoundException('Tarefa não encontrada');
    }
    const estaNaEquipe = (await this.repositorio.listarEquipe(tarefaId)).some((m) => m.usuarioId === ator.id);
    if (!usuarioPodeVerTarefa(ator, tarefa, estaNaEquipe)) {
      throw new NotFoundException('Tarefa não encontrada');
    }

    const [comentarios, movimentos, anexos, atribuicoes] = await Promise.all([
      this.repositorio.listarComentarios(tarefaId),
      this.repositorio.listarHistorico(tarefaId),
      this.repositorio.listarAnexos(tarefaId),
      this.repositorio.listarAtribuicoes(tarefaId),
    ]);

    const eventos: EventoFeedTarefas[] = [
      ...comentarios.map((comentario) => ({
        tipo: 'comentario' as const,
        tarefaId: comentario.tarefaId,
        criadoEm: comentario.criadoEm,
        comentario,
      })),
      ...movimentos.map((movimento) => ({
        tipo: 'movimentacao' as const,
        tarefaId: movimento.tarefaId,
        criadoEm: movimento.criadoEm,
        movimento,
      })),
      ...anexos.map((anexo) => ({
        tipo: 'anexo' as const,
        tarefaId: anexo.tarefaId,
        criadoEm: anexo.criadoEm,
        anexo,
      })),
      ...atribuicoes.map((atribuicao) => ({
        tipo: 'atribuicao' as const,
        tarefaId: atribuicao.tarefaId,
        criadoEm: atribuicao.criadoEm,
        atribuicao,
      })),
    ];

    return eventos.sort((a, b) => new Date(b.criadoEm).getTime() - new Date(a.criadoEm).getTime());
  }
}
