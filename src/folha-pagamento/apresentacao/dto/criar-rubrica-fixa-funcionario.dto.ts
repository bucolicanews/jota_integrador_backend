import { IsNumber, IsOptional, IsUUID, Min } from 'class-validator';

export class CriarRubricaFixaFuncionarioDto {
  @IsUUID()
  rubricaId!: string;

  @IsOptional()
  @IsNumber()
  @Min(0.01)
  valor?: number | null;

  @IsOptional()
  @IsNumber()
  @Min(0.01)
  percentual?: number | null;
}
