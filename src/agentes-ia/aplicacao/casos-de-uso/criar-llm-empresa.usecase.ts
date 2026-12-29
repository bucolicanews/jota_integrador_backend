import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { CofreCriptografiaService } from '../../../common/cofre/cofre-criptografia.service';
import { ProvedorLlmAgenteIa } from '../portas/agente-ia-llm-globais-repositorio.port';
import {
  AGENTE_IA_LLM_EMPRESA_REPOSITORIO,
  AgenteIaLlmEmpresaRepositorioPort,
  ConfiguracaoLlmEmpresaAgenteIa,
} from '../portas/agente-ia-llm-empresa-repositorio.port';

export interface DadosCriarLlmEmpresa {
  empresaId: string;
  provedorLlm: ProvedorLlmAgenteIa;
  modelo: string | null;
  chaveApi: string;
  ordem: number;
  atualizadoPor: string;
}

/** BYOK: a partir da primeira entrada ativa, a execução dessa empresa nunca mais debita crédito da plataforma (AgenteCadeiaLlmService tenta BYOK antes da cadeia global, sempre). */
@Injectable()
export class CriarLlmEmpresaUseCase {
  constructor(
    @Inject(AGENTE_IA_LLM_EMPRESA_REPOSITORIO) private readonly llmEmpresa: AgenteIaLlmEmpresaRepositorioPort,
    private readonly cofre: CofreCriptografiaService,
  ) {}

  async executar(dados: DadosCriarLlmEmpresa): Promise<ConfiguracaoLlmEmpresaAgenteIa> {
    if (!dados.chaveApi?.trim()) throw new BadRequestException('Chave de API é obrigatória');

    const chaveApiCifrada = this.cofre.cifrar(Buffer.from(dados.chaveApi, 'utf-8'));
    return this.llmEmpresa.criar({
      empresaId: dados.empresaId,
      provedorLlm: dados.provedorLlm,
      modelo: dados.modelo,
      chaveApiCifrada,
      ordem: dados.ordem,
      atualizadoPor: dados.atualizadoPor,
    });
  }
}
