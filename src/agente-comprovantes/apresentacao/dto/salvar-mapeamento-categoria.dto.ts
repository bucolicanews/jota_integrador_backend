import { IsArray, IsString, IsUUID, MinLength } from 'class-validator';

export class SalvarMapeamentoCategoriaDto {
  @IsString()
  @MinLength(1)
  categoria!: string;

  @IsUUID()
  contaId!: string;

  @IsArray()
  @IsString({ each: true })
  palavrasChave!: string[];
}
