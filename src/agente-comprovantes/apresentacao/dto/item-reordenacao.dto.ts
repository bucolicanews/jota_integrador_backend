import { IsInt, IsUUID } from 'class-validator';

export class ItemReordenacaoDto {
  @IsUUID()
  id!: string;

  @IsInt()
  ordem!: number;
}
