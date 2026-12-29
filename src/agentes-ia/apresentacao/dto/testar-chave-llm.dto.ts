import { IsIn, IsString, MinLength } from 'class-validator';
import { ProvedorLlmAgenteIa } from '../../aplicacao/portas/agente-ia-llm-globais-repositorio.port';

export class TestarChaveLlmDto {
  @IsIn(['anthropic', 'openai', 'grok', 'gemini'])
  provedorLlm!: ProvedorLlmAgenteIa;

  @IsString()
  @MinLength(8)
  chaveApi!: string;
}
