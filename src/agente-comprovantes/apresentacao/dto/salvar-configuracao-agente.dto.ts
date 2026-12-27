import { IsBoolean, IsIn, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';
import { PROVEDORES_LLM, ProvedorLlm } from '../../dominio/configuracao-agente-comprovantes';

export class SalvarConfiguracaoAgenteDto {
  @IsIn(PROVEDORES_LLM)
  provedorLlm!: ProvedorLlm;

  @IsOptional()
  @IsString()
  @MinLength(1)
  chaveApi?: string;

  @IsOptional()
  @IsUUID()
  contaCaixaBancoPadraoId?: string | null;

  @IsBoolean()
  ativo!: boolean;
}
