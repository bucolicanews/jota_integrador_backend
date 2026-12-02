import { IsOptional, IsString, Matches } from 'class-validator';

export class GerarDasCodigoBarrasMeiDto {
  @IsString()
  @Matches(/^\d{6}$/, { message: 'periodoApuracao deve estar no formato AAAAMM' })
  periodoApuracao!: string;

  @IsOptional()
  @IsString()
  dataConsolidacao?: string;
}
