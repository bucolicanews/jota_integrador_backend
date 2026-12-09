import { IsIn, IsNumber, IsOptional, Min } from 'class-validator';

export class SalvarConfiguracaoFolhaDto {
  @IsOptional()
  @IsIn([1, 2, 3])
  ratAliquotaPercentual?: number | null;

  @IsOptional()
  @IsNumber()
  @Min(0)
  fapAjuste?: number | null;

  @IsOptional()
  @IsNumber()
  @Min(0)
  terceirosPercentual?: number | null;

  @IsOptional()
  @IsIn(['I', 'II', 'III', 'IV', 'V'])
  anexoSimplesNacional?: string | null;

  @IsOptional()
  @IsNumber()
  @Min(0)
  percentualHoraExtra?: number | null;
}
