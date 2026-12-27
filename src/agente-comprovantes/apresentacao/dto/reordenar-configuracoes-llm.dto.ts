import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, ValidateNested } from 'class-validator';
import { ItemReordenacaoDto } from './item-reordenacao.dto';

export class ReordenarConfiguracoesLlmDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ItemReordenacaoDto)
  itens!: ItemReordenacaoDto[];
}
