import { IsOptional, IsString, IsUUID, MinLength } from 'class-validator';

export class ExecutarAgenteDto {
  @IsString()
  @MinLength(2)
  recursoAnalisado!: string;

  @IsOptional()
  @IsUUID()
  referenciaRecursoId?: string;

  @IsString()
  @MinLength(1)
  pergunta!: string;
}
