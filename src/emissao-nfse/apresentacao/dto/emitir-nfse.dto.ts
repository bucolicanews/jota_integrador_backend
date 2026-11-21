import { IsNotEmpty, IsNumber, IsOptional, IsString, Matches, Min, ValidateIf } from 'class-validator';

export class EmitirNfseDto {
  @IsString()
  @IsNotEmpty()
  serie: string;

  @IsString()
  @IsNotEmpty()
  codigoTributacaoNacional: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'dataCompetencia deve ser AAAA-MM-DD' })
  dataCompetencia: string;

  @IsNumber()
  @Min(0.01)
  valorServico: number;

  @ValidateIf((dto: EmitirNfseDto) => !dto.tomadorCpf)
  @IsString()
  @IsOptional()
  tomadorCnpj?: string | null;

  @ValidateIf((dto: EmitirNfseDto) => !dto.tomadorCnpj)
  @IsString()
  @IsOptional()
  tomadorCpf?: string | null;

  @IsOptional()
  @IsString()
  tomadorNome?: string | null;
}
