import { IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength } from 'class-validator';
import { FrequenciaLicenca } from '../../aplicacao/portas/licencas-repositorio.port';

export class AtualizarLicencaDto {
  @IsOptional()
  @MinLength(1)
  @MaxLength(200)
  nome?: string;

  @IsOptional()
  @IsString()
  descricao?: string | null;

  @IsOptional()
  @IsIn(['mensal', 'bimestral', 'trimestral', 'semestral', 'anual', 'personalizada'])
  frequencia?: FrequenciaLicenca;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(3650)
  intervaloDias?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(365)
  diasAntecedenciaAlerta?: number;

  @IsOptional()
  @IsUUID()
  quadroId?: string;

  @IsOptional()
  @IsUUID()
  colunaInicialId?: string;
}
