import { Inject, Injectable } from '@nestjs/common';
import { AGENTE_IA_LLM_GLOBAIS_REPOSITORIO, AgenteIaLlmGlobaisRepositorioPort } from '../portas/agente-ia-llm-globais-repositorio.port';

@Injectable()
export class RemoverLlmGlobalUseCase {
  constructor(@Inject(AGENTE_IA_LLM_GLOBAIS_REPOSITORIO) private readonly llmGlobais: AgenteIaLlmGlobaisRepositorioPort) {}

  async executar(id: string): Promise<void> {
    return this.llmGlobais.remover(id);
  }
}
