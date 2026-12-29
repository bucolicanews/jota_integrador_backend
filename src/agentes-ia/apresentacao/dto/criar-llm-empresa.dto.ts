import { IsIn, IsInt, IsOptional, IsString, Min, MinLength } from 'class-validator';
import { ProvedorLlmAgenteIa } from '../../aplicacao/portas/agente-ia-llm-globais-repositorio.port';

export class CriarLlmEmpresaDto {
  @IsIn(['anthropic', 'openai', 'grok', 'gemini'])
  provedorLlm!: ProvedorLlmAgenteIa;

  @IsOptional()
  @IsString()
  modelo?: string;

  @IsString()
  @MinLength(8)
  chaveApi!: string;

  @IsInt()
  @Min(1)
  ordem!: number;
}
