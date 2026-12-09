import { IsBoolean, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';

export class AtualizarRubricaFolhaDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  nome?: string;

  @IsOptional()
  @IsBoolean()
  incideInss?: boolean;

  @IsOptional()
  @IsBoolean()
  incideIrrf?: boolean;

  @IsOptional()
  @IsBoolean()
  incideFgts?: boolean;

  @IsOptional()
  @IsBoolean()
  incideFerias?: boolean;

  @IsOptional()
  @IsBoolean()
  incideDecimoTerceiro?: boolean;

  @IsOptional()
  @IsUUID()
  contaDespesaId?: string | null;

  @IsOptional()
  @IsUUID()
  contaPassivoId?: string | null;
}
