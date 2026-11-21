import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class CriarSerieDto {
  @IsString()
  @MinLength(1)
  @MaxLength(5)
  @Matches(/^[A-Za-z0-9]+$/, { message: 'serie só pode conter letras e números' })
  serie: string;
}
