import { IsBoolean, IsNumber, IsString, Matches, Min } from 'class-validator';

export class TransmitirDeclaracaoDasnSimeiDto {
  @IsString()
  @Matches(/^\d{4}$/, { message: 'anoCalendario deve estar no formato AAAA' })
  anoCalendario!: string;

  @IsNumber()
  @Min(0)
  valorReceitaComercio!: number;

  @IsNumber()
  @Min(0)
  valorReceitaServico!: number;

  @IsBoolean()
  indicadorEmpregado!: boolean;
}
