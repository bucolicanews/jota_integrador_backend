import { IsOptional, IsUUID, MaxLength, MinLength } from 'class-validator';

export class CriarQuadroDto {
  @MinLength(1)
  @MaxLength(60)
  nome!: string;

  /** Quando informado, seed das colunas vem do modelo global em vez de COLUNAS_PADRAO. */
  @IsOptional()
  @IsUUID()
  modeloId?: string;
}
