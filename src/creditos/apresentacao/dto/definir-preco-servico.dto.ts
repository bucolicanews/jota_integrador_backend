import { IsInt, Min } from 'class-validator';

export class DefinirPrecoServicoDto {
  @IsInt()
  @Min(0)
  quantidadeCreditos: number;
}
