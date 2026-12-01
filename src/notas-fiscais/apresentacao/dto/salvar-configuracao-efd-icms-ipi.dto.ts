import { IsIn, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class SalvarConfiguracaoEfdIcmsIpiDto {
  @IsOptional()
  @IsString()
  uf?: string | null;

  @IsOptional()
  @IsString()
  inscricaoEstadual?: string | null;

  @IsIn(['0', '1'])
  indicadorAtividade!: '0' | '1';

  @IsIn(['A', 'B', 'C'])
  indicadorPerfil!: 'A' | 'B' | 'C';

  @IsString()
  @IsNotEmpty()
  codVersaoLeiaute!: string;
}
