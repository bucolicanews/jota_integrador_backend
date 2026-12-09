import { IsBoolean, IsIn, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';

export class CriarRubricaFolhaDto {
  @IsString()
  @MinLength(1)
  nome!: string;

  @IsIn(['provento', 'desconto'])
  tipo!: 'provento' | 'desconto';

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
