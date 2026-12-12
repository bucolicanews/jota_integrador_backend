import { IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * undefined = campo intocado; string vazia ou null = remove a senha (usecase grava
 * null). Nunca aceita objeto/array (mass assignment) -- classe fechada, 7 campos fixos.
 */
export class AtualizarCredenciaisEmpresaDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  senhaCertificado?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  senhaGov?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  senhaPrefeituraAnanindeua?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  senhaPrefeituraBelem?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  senhaSerpro?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  senhaSimples?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  senhaSisgatBombeiro?: string | null;
}
