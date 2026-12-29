import { IsString, Matches, MinLength } from 'class-validator';

export class CriarAgenteDto {
  @IsString()
  @MinLength(3)
  nome!: string;

  @IsString()
  @Matches(/^[a-z0-9-]+$/, { message: 'slug só pode ter letras minúsculas, números e hífen' })
  slug!: string;

  @IsString()
  @MinLength(10)
  descricao!: string;

  @IsString()
  @MinLength(2)
  dominio!: string;

  @IsString()
  @MinLength(2)
  modeloLlm!: string;

  @IsString()
  @MinLength(20)
  systemPromptBase!: string;
}
