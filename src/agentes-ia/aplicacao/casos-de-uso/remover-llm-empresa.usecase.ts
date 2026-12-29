import { Inject, Injectable } from '@nestjs/common';
import { AGENTE_IA_LLM_EMPRESA_REPOSITORIO, AgenteIaLlmEmpresaRepositorioPort } from '../portas/agente-ia-llm-empresa-repositorio.port';

@Injectable()
export class RemoverLlmEmpresaUseCase {
  constructor(@Inject(AGENTE_IA_LLM_EMPRESA_REPOSITORIO) private readonly llmEmpresa: AgenteIaLlmEmpresaRepositorioPort) {}

  async executar(id: string, empresaId: string): Promise<void> {
    return this.llmEmpresa.remover(id, empresaId);
  }
}
