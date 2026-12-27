import { Inject, Injectable } from '@nestjs/common';
import { CONFIGURACOES_LLM_REPOSITORIO, ConfiguracoesLlmRepositorioPort, ItemReordenacao } from '../portas/configuracoes-llm-repositorio.port';

@Injectable()
export class ReordenarConfiguracoesLlmUseCase {
  constructor(@Inject(CONFIGURACOES_LLM_REPOSITORIO) private readonly repositorio: ConfiguracoesLlmRepositorioPort) {}

  executar(empresaId: string, itens: ItemReordenacao[]): Promise<void> {
    return this.repositorio.reordenar(empresaId, itens);
  }
}
