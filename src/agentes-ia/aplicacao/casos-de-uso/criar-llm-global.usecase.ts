import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { CofreCriptografiaService } from '../../../common/cofre/cofre-criptografia.service';
import { ConfiguracaoLlmGlobal, AGENTE_IA_LLM_GLOBAIS_REPOSITORIO, AgenteIaLlmGlobaisRepositorioPort, ProvedorLlmAgenteIa } from '../portas/agente-ia-llm-globais-repositorio.port';

export interface DadosCriarLlmGlobal {
  provedorLlm: ProvedorLlmAgenteIa;
  modelo: string;
  chaveApi: string;
  ordem: number;
  atualizadoPor: string;
}

/** Entrada da cadeia GLOBAL sempre exige modelo explícito (diferente do BYOK, onde modelo null = default do adapter) -- sem modelo não dá pra achar o preço em agentes_ia_precos_tokens antes de debitar crédito. */
@Injectable()
export class CriarLlmGlobalUseCase {
  constructor(
    @Inject(AGENTE_IA_LLM_GLOBAIS_REPOSITORIO) private readonly llmGlobais: AgenteIaLlmGlobaisRepositorioPort,
    private readonly cofre: CofreCriptografiaService,
  ) {}

  async executar(dados: DadosCriarLlmGlobal): Promise<ConfiguracaoLlmGlobal> {
    if (!dados.modelo?.trim()) throw new BadRequestException('Entrada da cadeia global exige modelo explícito (usado pra achar o preço por token)');
    if (!dados.chaveApi?.trim()) throw new BadRequestException('Chave de API é obrigatória');

    const chaveApiCifrada = this.cofre.cifrar(Buffer.from(dados.chaveApi, 'utf-8'));
    return this.llmGlobais.criar({
      provedorLlm: dados.provedorLlm,
      modelo: dados.modelo.trim(),
      chaveApiCifrada,
      ordem: dados.ordem,
      atualizadoPor: dados.atualizadoPor,
    });
  }
}
