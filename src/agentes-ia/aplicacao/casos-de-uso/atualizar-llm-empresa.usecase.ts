import { Inject, Injectable } from '@nestjs/common';
import { CofreCriptografiaService } from '../../../common/cofre/cofre-criptografia.service';
import {
  AGENTE_IA_LLM_EMPRESA_REPOSITORIO,
  AgenteIaLlmEmpresaRepositorioPort,
  ConfiguracaoLlmEmpresaAgenteIa,
} from '../portas/agente-ia-llm-empresa-repositorio.port';

export interface DadosAtualizarLlmEmpresa {
  modelo?: string | null;
  chaveApi?: string;
  ordem?: number;
  ativo?: boolean;
  atualizadoPor: string;
}

@Injectable()
export class AtualizarLlmEmpresaUseCase {
  constructor(
    @Inject(AGENTE_IA_LLM_EMPRESA_REPOSITORIO) private readonly llmEmpresa: AgenteIaLlmEmpresaRepositorioPort,
    private readonly cofre: CofreCriptografiaService,
  ) {}

  async executar(id: string, empresaId: string, dados: DadosAtualizarLlmEmpresa): Promise<ConfiguracaoLlmEmpresaAgenteIa> {
    return this.llmEmpresa.atualizar(id, empresaId, {
      modelo: dados.modelo,
      chaveApiCifrada: dados.chaveApi ? this.cofre.cifrar(Buffer.from(dados.chaveApi, 'utf-8')) : undefined,
      ordem: dados.ordem,
      ativo: dados.ativo,
      atualizadoPor: dados.atualizadoPor,
    });
  }
}
