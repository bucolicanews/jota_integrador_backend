export interface AtorTarefa {
  id: string;
  nuncaRestringe: boolean;
}

/**
 * Dono/sistema (nuncaRestringe) vê tudo -- precisa administrar o quadro inteiro.
 * Atribuído vê a própria tarefa. Equipe (tarefas_equipe, candidato que ainda não foi
 * atribuído) só vê -- participa da fila, mas não é dono nem está com a tarefa agora.
 * Quem não é nenhum dos três nunca deveria nem saber que a tarefa existe (controller
 * trata a falha como NotFoundException, nunca Forbidden, pra não confirmar existência).
 */
export function usuarioPodeVerTarefa(
  ator: AtorTarefa,
  tarefa: { atribuidoA: string | null },
  estaNaEquipe: boolean,
): boolean {
  return ator.nuncaRestringe || tarefa.atribuidoA === ator.id || estaNaEquipe;
}

/**
 * Dono e o atribuído AGEM (editar/mover/excluir/anexar/gerenciar equipe) -- equipe
 * simples (candidato, não atribuído agora) só vê, nunca age. Comentar é mais estrito
 * ainda (só o atribuído, nem dono) -- regra própria e anterior a esta,
 * CriarComentarioTarefaUseCase, não usa este helper.
 */
export function usuarioPodeAgirNaTarefa(ator: AtorTarefa, tarefa: { atribuidoA: string | null }): boolean {
  return ator.nuncaRestringe || tarefa.atribuidoA === ator.id;
}
