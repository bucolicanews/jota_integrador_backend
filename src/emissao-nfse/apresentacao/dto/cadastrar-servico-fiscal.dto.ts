import { IsNumber, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class CadastrarServicoFiscalDto {
  @IsString()
  @MinLength(1)
  @MaxLength(20)
  codigoTributacaoNacional: string;

  @IsString()
  @MinLength(2)
  @MaxLength(200)
  descricao: string;

  @IsNumber()
  @Min(0)
  @Max(100)
  aliquotaIss: number;
}
