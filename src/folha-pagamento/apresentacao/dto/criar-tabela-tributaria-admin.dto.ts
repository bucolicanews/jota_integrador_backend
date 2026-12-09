import { Type } from 'class-transformer';
import { IsIn, IsISO8601, IsNumber, IsOptional, IsString, Min, ValidateNested } from 'class-validator';

export class FaixaTributariaDto {
  @IsNumber()
  @Min(1)
  ordem!: number;

  @IsNumber()
  @Min(0)
  valorDe!: number;

  @IsOptional()
  @IsNumber()
  valorAte?: number | null;

  @IsNumber()
  @Min(0)
  aliquotaPercentual!: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  parcelaDeduzir?: number;
}

export class CriarTabelaTributariaAdminDto {
  @IsIn(['inss', 'irrf', 'fgts', 'inss_patronal'])
  tipo!: 'inss' | 'irrf' | 'fgts' | 'inss_patronal';

  @IsISO8601({ strict: true })
  vigenciaInicio!: string;

  @IsOptional()
  @IsString()
  descricao?: string | null;

  @IsOptional()
  parametros?: Record<string, number>;

  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => FaixaTributariaDto)
  faixas?: FaixaTributariaDto[];
}
