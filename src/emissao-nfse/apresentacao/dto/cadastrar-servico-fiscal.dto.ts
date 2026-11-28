import { IsIn, IsNumber, IsOptional, IsString, Max, MaxLength, Min, MinLength, ValidateIf } from 'class-validator';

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

  // DPS/infDPS/valores/trib/tribMun/tribISSQN (XSD oficial) -- default '1' (tributável, caso comum).
  @IsOptional()
  @IsIn(['1', '2', '3', '4'])
  tribIssqn?: '1' | '2' | '3' | '4' = '1';

  // Só tem efeito quando tribIssqn='2' (imunidade) -- ignorado pelo usecase nos demais casos.
  @IsOptional()
  @ValidateIf((dto) => dto.tribIssqn === '2')
  @IsIn(['0', '1', '2', '3', '4', '5'])
  tipoImunidadeIssqn?: '0' | '1' | '2' | '3' | '4' | '5' | null;

  // DPS/infDPS/valores/trib/tribMun/tpRetISSQN (XSD oficial) -- default '1' (não retido, caso comum).
  @IsOptional()
  @IsIn(['1', '2', '3'])
  tipoRetencaoIssqn?: '1' | '2' | '3' = '1';
}
