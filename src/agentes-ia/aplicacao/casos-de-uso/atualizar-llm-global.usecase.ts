import { Inject, Injectable } from '@nestjs/common';
import { CofreCriptografiaService } from '../../../common/cofre/cofre-criptografia.service';
import { ConfiguracaoLlmGlobal, AGENTE_IA_LLM_GLOBAIS_REPOSITORIO, AgenteIaLlmGlobaisRepositorioPort } from '../portas/agente-ia-llm-globais-repositorio.port';

export interface DadosAtualizarLlmGlobal {
  modelo?: string;
  chaveApi?: string;
  ordem?: number;
  ativo?: boolean;
  atualizadoPor: string;
}

@Injectable()
export class AtualizarLlmGlobalUseCase {
  constructor(
    @Inject(AGENTE_IA_LLM_GLOBAIS_REPOSITORIO) private readonly llmGlobais: AgenteIaLlmGlobaisRepositorioPort,
    private readonly cofre: CofreCriptografiaService,
  ) {}

  async executar(id: string, dados: DadosAtualizarLlmGlobal): Promise<ConfiguracaoLlmGlobal> {
    return this.llmGlobais.atualizar(id, {
      modelo: dados.modelo,
      chaveApiCifrada: dados.chaveApi ? this.cofre.cifrar(Buffer.from(dados.chaveApi, 'utf-8')) : undefined,
      ordem: dados.ordem,
      ativo: dados.ativo,
      atualizadoPor: dados.atualizadoPor,
    });
  }
}
