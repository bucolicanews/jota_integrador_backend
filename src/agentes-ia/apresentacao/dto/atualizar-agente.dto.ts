import { IsIn, IsOptional, IsString, MinLength } from 'class-validator';

export class AtualizarAgenteDto {
  @IsOptional()
  @IsString()
  @MinLength(3)
  nome?: string;

  @IsOptional()
  @IsString()
  @MinLength(10)
  descricao?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  dominio?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  modeloLlm?: string;

  @IsOptional()
  @IsString()
  @MinLength(20)
  systemPromptBase?: string;

  @IsOptional()
  @IsIn(['ativo', 'inativo'])
  status?: 'ativo' | 'inativo';
}
