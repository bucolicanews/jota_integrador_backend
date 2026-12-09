import { IsOptional, IsUUID } from 'class-validator';

export class SalvarConfiguracaoLancamentosFolhaDto {
  @IsUUID()
  contaDespesaSalarioId!: string;

  @IsUUID()
  contaPassivoSalarioAPagarId!: string;

  @IsUUID()
  contaDespesaInssId!: string;

  @IsUUID()
  contaPassivoInssId!: string;

  @IsOptional()
  @IsUUID()
  contaDespesaIrrfId?: string | null;

  @IsOptional()
  @IsUUID()
  contaPassivoIrrfId?: string | null;

  @IsOptional()
  @IsUUID()
  contaDespesaFgtsId?: string | null;

  @IsOptional()
  @IsUUID()
  contaPassivoFgtsId?: string | null;

  @IsOptional()
  @IsUUID()
  contaDespesaInssPatronalId?: string | null;

  @IsOptional()
  @IsUUID()
  contaPassivoInssPatronalId?: string | null;
}
