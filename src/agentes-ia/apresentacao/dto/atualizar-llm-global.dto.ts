import { IsBoolean, IsInt, IsOptional, IsString, Min, MinLength } from 'class-validator';

export class AtualizarLlmGlobalDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  modelo?: string;

  @IsOptional()
  @IsString()
  @MinLength(8)
  chaveApi?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  ordem?: number;

  @IsOptional()
  @IsBoolean()
  ativo?: boolean;
}
