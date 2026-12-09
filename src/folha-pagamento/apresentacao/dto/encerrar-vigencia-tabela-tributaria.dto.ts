import { IsISO8601 } from 'class-validator';

export class EncerrarVigenciaTabelaTributariaDto {
  @IsISO8601({ strict: true })
  vigenciaFim!: string;
}
