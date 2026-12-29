import { Inject, Injectable } from '@nestjs/common';
import { CofreCriptografiaService } from '../../../common/cofre/cofre-criptografia.service';
import { ProvedorLlmAgenteIa } from '../portas/agente-ia-llm-globais-repositorio.port';
import { AGENTE_IA_LLM_EMPRESA_REPOSITORIO, AgenteIaLlmEmpresaRepositorioPort } from '../portas/agente-ia-llm-empresa-repositorio.port';

export interface ConfiguracaoLlmEmpresaParaExibicao {
  id: string;
  provedorLlm: ProvedorLlmAgenteIa;
  modelo: string | null;
  /** Decifrada -- mesmo padrão de ListarConfiguracoesLlmUseCase (agente-comprovantes), volta em claro só pro dono da empresa/contador reeditar. */
  chaveApi: string;
  ordem: number;
  ativo: boolean;
}

@Injectable()
export class ListarLlmEmpresaUseCase {
  constructor(
    @Inject(AGENTE_IA_LLM_EMPRESA_REPOSITORIO) private readonly llmEmpresa: AgenteIaLlmEmpresaRepositorioPort,
    private readonly cofre: CofreCriptografiaService,
  ) {}

  async executar(empresaId: string): Promise<ConfiguracaoLlmEmpresaParaExibicao[]> {
    const configuracoes = await this.llmEmpresa.listarPorEmpresa(empresaId);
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
