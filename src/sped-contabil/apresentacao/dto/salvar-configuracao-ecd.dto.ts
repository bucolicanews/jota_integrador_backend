import { IsDateString, IsIn, IsOptional, IsString, Matches } from 'class-validator';

export class SalvarConfiguracaoEcdDto {
  @IsOptional()
  @IsString()
  uf?: string | null;

  @IsOptional()
  @IsString()
  inscricaoEstadual?: string | null;

  @IsOptional()
  @IsString()
  nire?: string | null;

  @IsOptional()
  @IsString()
  naturezaJuridica?: string | null;

  @IsIn(['S', 'N'])
  indicadorGrandePorte!: 'S' | 'N';

  @IsOptional()
  @IsDateString()
  dataAbertura?: string | null;

  @Matches(/^\d{2}-\d{2}$/, { message: 'dataEncerramentoExercicioSocial deve estar no formato MM-DD' })
  dataEncerramentoExercicioSocial!: string;

  @IsIn(['completa', 'sem_demonstracoes', 'com_recibo'])
  tipoEscrituracao!: 'completa' | 'sem_demonstracoes' | 'com_recibo';
}
