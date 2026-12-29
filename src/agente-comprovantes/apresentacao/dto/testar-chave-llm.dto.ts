import { IsIn, IsString, MinLength } from 'class-validator';
import { PROVEDORES_LLM, ProvedorLlm } from '../../dominio/configuracao-agente-comprovantes';

export class TestarChaveLlmDto {
  @IsIn(PROVEDORES_LLM)
  provedorLlm!: ProvedorLlm;

  @IsString()
  @MinLength(8)
  chaveApi!: string;
}
