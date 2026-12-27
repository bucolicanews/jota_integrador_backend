import { IsBoolean, IsIn, IsOptional, IsString, MinLength } from 'class-validator';
import { PROVEDORES_LLM, ProvedorLlm } from '../../dominio/configuracao-agente-comprovantes';

export class AtualizarConfiguracaoLlmDto {
  @IsOptional()
  @IsIn(PROVEDORES_LLM)
  provedorLlm?: ProvedorLlm;

  @IsOptional()
  @IsString()
  modelo?: string | null;

  @IsOptional()
  @IsString()
  @MinLength(1)
  chaveApi?: string;

  @IsOptional()
  @IsBoolean()
  ativo?: boolean;
}
