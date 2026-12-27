import { IsIn, IsOptional, IsString, MinLength } from 'class-validator';
import { PROVEDORES_LLM, ProvedorLlm } from '../../dominio/configuracao-agente-comprovantes';

export class CriarConfiguracaoLlmDto {
  @IsIn(PROVEDORES_LLM)
  provedorLlm!: ProvedorLlm;

  @IsOptional()
  @IsString()
  modelo?: string | null;

  @IsString()
  @MinLength(1)
  chaveApi!: string;
}
