import { IsIn, IsNotEmpty, IsString, IsUUID } from 'class-validator';

export class ParNotaFiscalLoteDto {
  @IsUUID()
  notaId: string;

  @IsString()
  @IsNotEmpty()
  numeroNfse: string;

  @IsIn(['avista', 'aprazo'])
  modoRecebimento: 'avista' | 'aprazo';
}
