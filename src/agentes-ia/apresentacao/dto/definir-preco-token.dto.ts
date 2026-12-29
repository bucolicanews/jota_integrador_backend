import { IsIn, IsNumber, IsString, Min, MinLength } from 'class-validator';
import { ProvedorLlmAgenteIa } from '../../aplicacao/portas/agente-ia-llm-globais-repositorio.port';

export class DefinirPrecoTokenDto {
  @IsIn(['anthropic', 'openai', 'grok', 'gemini'])
  provedorLlm!: ProvedorLlmAgenteIa;

  @IsString()
  @MinLength(2)
  modelo!: string;

  @IsNumber()
  @Min(0)
  creditosPor1kTokensEntrada!: number;

  @IsNumber()
  @Min(0)
  creditosPor1kTokensSaida!: number;
}
