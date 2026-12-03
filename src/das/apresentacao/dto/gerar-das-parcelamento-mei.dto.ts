import { IsIn, IsString, Matches } from 'class-validator';
import { PROGRAMAS_PARCELAMENTO_MEI, ProgramaParcelamentoMei } from '../../dominio/parcelamento-mei';

export class GerarDasParcelamentoMeiDto {
  @IsString()
  @IsIn(PROGRAMAS_PARCELAMENTO_MEI)
  programa!: ProgramaParcelamentoMei;

  @IsString()
  @Matches(/^\d{6}$/, { message: 'parcelaParaEmitir deve estar no formato AAAAMM' })
  parcelaParaEmitir!: string;
}
