import { CriarModeloQuadroTarefasDto } from './criar-modelo-quadro-tarefas.dto';

/** Mesmo shape de criar -- edição substitui nome e colunas inteiras, não há PATCH parcial de 1 coluna. */
export class AtualizarModeloQuadroTarefasDto extends CriarModeloQuadroTarefasDto {}
