import { Inject, Injectable } from '@nestjs/common';
import { CONFIGURACOES_LLM_REPOSITORIO, ConfiguracoesLlmRepositorioPort } from '../portas/configuracoes-llm-repositorio.port';

@Injectable()
export class RemoverConfiguracaoLlmUseCase {
  constructor(@Inject(CONFIGURACOES_LLM_REPOSITORIO) private readonly repositorio: ConfiguracoesLlmRepositorioPort) {}

  executar(id: string, empresaId: string): Promise<void> {
    return this.repositorio.remover(id, empresaId);
  }
}
