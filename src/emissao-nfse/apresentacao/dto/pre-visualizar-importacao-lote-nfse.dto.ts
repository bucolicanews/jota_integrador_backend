import { IsNotEmpty, IsString } from 'class-validator';

export class PreVisualizarImportacaoLoteNfseDto {
  @IsString()
  @IsNotEmpty()
  xmlLote: string;
}
