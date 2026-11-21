import { IsIn, IsString, MaxLength, MinLength, ValidateIf } from 'class-validator';
import { EmitirNfseDto } from './emitir-nfse.dto';

const CODIGOS_MOTIVO_SUBSTITUICAO = ['01', '02', '03', '04', '05', '99'];

/** Dados da nota NOVA (que substitui a antiga). codigoMotivo/descricaoMotivo vão pro campo `infDPS/subst` do DPS novo -- o ADN cancela a antiga automaticamente, nunca chamamos cancelamento manual. */
export class SubstituirNfseDto extends EmitirNfseDto {
  @IsString()
  @IsIn(CODIGOS_MOTIVO_SUBSTITUICAO)
  codigoMotivo: string;

  // Obrigatório só quando codigoMotivo='99' (Outros) -- validação de negócio real fica no
  // usecase/XSD, aqui só o formato quando informado.
  @ValidateIf((dto: SubstituirNfseDto) => dto.codigoMotivo === '99')
  @IsString()
  @MinLength(15)
  @MaxLength(255)
  descricaoMotivo?: string;
}
