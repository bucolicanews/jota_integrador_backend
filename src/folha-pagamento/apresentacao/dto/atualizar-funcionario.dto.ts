import { IsArray, IsDateString, IsIn, IsNumber, IsOptional, IsString, IsUUID, Min, MinLength } from 'class-validator';

const DIAS_SEMANA_VALIDOS = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];

export class AtualizarFuncionarioDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  nome?: string;

  @IsOptional()
  @IsString()
  cargo?: string | null;

  @IsOptional()
  @IsString()
  categoriaEsocial?: string | null;

  @IsOptional()
  @IsNumber()
  @Min(0.01)
  salarioBase?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  qtdeDependentes?: number;

  @IsOptional()
  @IsDateString()
  dataDemissao?: string | null;

  @IsOptional()
  @IsUUID()
  usuarioId?: string | null;

  @IsOptional()
  @IsNumber()
  @Min(0)
  cargaHorariaSemanal?: number | null;

  @IsOptional()
  @IsIn(['6x1', '5x2', '12x36', 'outra'])
  tipoEscala?: string | null;

  @IsOptional()
  @IsArray()
  @IsIn(DIAS_SEMANA_VALIDOS, { each: true })
  diasFolgaFixos?: string[] | null;

  @IsOptional()
  @IsString()
  cbo?: string | null;

  @IsOptional()
  @IsString()
  grauInstrucao?: string | null;

  @IsOptional()
  @IsString()
  nacionalidade?: string | null;

  @IsOptional()
  @IsString()
  racaCor?: string | null;

  @IsOptional()
  @IsString()
  ctpsNumero?: string | null;

  @IsOptional()
  @IsString()
  ctpsSerie?: string | null;

  @IsOptional()
  @IsString()
  ctpsUf?: string | null;

  @IsOptional()
  @IsString()
  tipoAdmissao?: string | null;

  @IsOptional()
  @IsString()
  enderecoCep?: string | null;

  @IsOptional()
  @IsString()
  enderecoLogradouro?: string | null;

  @IsOptional()
  @IsString()
  enderecoNumero?: string | null;

  @IsOptional()
  @IsString()
  enderecoComplemento?: string | null;

  @IsOptional()
  @IsString()
  enderecoBairro?: string | null;

  @IsOptional()
  @IsString()
  enderecoMunicipioCodigoIbge?: string | null;

  @IsOptional()
  @IsString()
  enderecoUf?: string | null;
}
