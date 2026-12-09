import { Type } from 'class-transformer';
import { IsOptional, IsPositive, IsUUID, Matches, ValidateNested } from 'class-validator';

export class ItemAvulsoFolhaDto {
  @IsUUID()
  rubricaId!: string;

  @IsPositive()
  valor!: number;
}

export class CalcularFolhaDto {
  @Matches(/^\d{4}-\d{2}$/, { message: 'competencia deve ser AAAA-MM' })
  competencia!: string;

  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => ItemAvulsoFolhaDto)
  itens?: ItemAvulsoFolhaDto[];
}
