import { Matches } from 'class-validator';

export class ListarFolhasDto {
  @Matches(/^\d{4}-\d{2}$/, { message: 'competencia deve ser AAAA-MM' })
  competencia!: string;
}
