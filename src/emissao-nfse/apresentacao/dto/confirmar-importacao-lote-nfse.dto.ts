import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsNotEmpty, IsString, ValidateNested } from 'class-validator';
import { ParNotaFiscalLoteDto } from './par-nota-fiscal-lote.dto';

export class ConfirmarImportacaoLoteNfseDto {
  @IsString()
  @IsNotEmpty()
  xmlLote: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ParNotaFiscalLoteDto)
  pares: ParNotaFiscalLoteDto[];
}
