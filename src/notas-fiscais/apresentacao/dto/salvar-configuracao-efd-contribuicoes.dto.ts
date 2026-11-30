import { IsIn, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class SalvarConfiguracaoEfdContribuicoesDto {
  @IsOptional()
  @IsString()
  uf?: string | null;

  @IsOptional()
  @IsString()
  inscricaoEstadual?: string | null;

  @IsIn(['0', '1', '2', '3', '4', '9'])
  indicadorAtividade!: '0' | '1' | '2' | '3' | '4' | '9';

  @IsIn(['cumulativo', 'nao_cumulativo'])
  regimeApuracao!: 'cumulativo' | 'nao_cumulativo';

  @IsOptional()
  @IsString()
  contabilistaNome?: string | null;

  @IsOptional()
  @IsString()
  contabilistaCpf?: string | null;

  @IsOptional()
  @IsString()
  contabilistaCrc?: string | null;

  @IsString()
  @IsNotEmpty()
  codVersaoLeiaute!: string;
}
