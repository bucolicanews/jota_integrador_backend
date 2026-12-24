import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, MaxLength, MinLength, ValidateNested } from 'class-validator';
import { ColunaModeloDto } from './coluna-modelo.dto';

export class CriarModeloQuadroTarefasDto {
  @MinLength(1)
  @MaxLength(60)
  nome!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ColunaModeloDto)
  colunas!: ColunaModeloDto[];
}
