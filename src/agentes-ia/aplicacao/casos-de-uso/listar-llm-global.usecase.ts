import { Inject, Injectable } from '@nestjs/common';
import { CofreCriptografiaService } from '../../../common/cofre/cofre-criptografia.service';
import { ProvedorLlmAgenteIa, AGENTE_IA_LLM_GLOBAIS_REPOSITORIO, AgenteIaLlmGlobaisRepositorioPort } from '../portas/agente-ia-llm-globais-repositorio.port';

export interface ConfiguracaoLlmGlobalParaExibicao {
  id: string;
  provedorLlm: ProvedorLlmAgenteIa;
  modelo: string | null;
  /** Decifrada -- mesmo padrão de ListarConfiguracoesLlmUseCase (agente-comprovantes), volta em claro só pro SUPER_ADMIN reeditar. */
  chaveApi: string;
  ordem: number;
  ativo: boolean;
}

@Injectable()
export class ListarLlmGlobalUseCase {
  constructor(
    @Inject(AGENTE_IA_LLM_GLOBAIS_REPOSITORIO) private readonly llmGlobais: AgenteIaLlmGlobaisRepositorioPort,
    private readonly cofre: CofreCriptografiaService,
  ) {}

  async executar(): Promise<ConfiguracaoLlmGlobalParaExibicao[]> {
    const configuracoes = await this.llmGlobais.listar();
    return configuracoes.map((c) => ({
      id: c.id,
      provedorLlm: c.provedorLlm,
      modelo: c.modelo,
      chaveApi: this.cofre.decifrar(c.chaveApiCifrada).toString('utf-8'),
      ordem: c.ordem,
      ativo: c.ativo,
    }));
  }
}
