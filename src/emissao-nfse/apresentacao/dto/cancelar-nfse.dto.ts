import { IsIn, IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class CancelarNfseDto {
  // e101101/cMotivo -- catálogo CONFIRMADO contra o XSD oficial (TE101101): 1=Erro na
  // Emissão, 2=Serviço não Prestado, 9=Outros.
  @IsIn(['1', '2', '9'])
  codigoMotivo: '1' | '2' | '9';

  // e101101/xMotivo -- OBRIGATÓRIO no XSD pra todo cMotivo, não só pra "9".
  @IsString()
  @IsNotEmpty()
  @MinLength(5)
  @MaxLength(255)
  motivo: string;
}
