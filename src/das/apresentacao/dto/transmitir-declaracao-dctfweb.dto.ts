import { IsIn, IsOptional, IsString, Matches } from 'class-validator';
import { CATEGORIA_DCTFWEB } from '../../dominio/dctfweb';

const CATEGORIAS_VALIDAS = Object.values(CATEGORIA_DCTFWEB);

/** Formato dos campos "dados" conforme a doc oficial (apicenter.estaleiro.serpro.gov.br/.../solucoes/integra-dctfweb/dctfweb/servicos/entregar_declaracao/, consultada 2026-12-08). */
export class TransmitirDeclaracaoDctfwebDto {
  @IsIn(CATEGORIAS_VALIDAS)
  categoria!: number;

  @IsString()
  @Matches(/^\d{4}$/, { message: 'anoPA deve estar no formato AAAA' })
  anoPA!: string;

  /** Obrigatório pra toda categoria, exceto 13º salário (41/51) -- validado de novo no usecase (`validarPeriodoDctfweb`), não só aqui. */
  @IsOptional()
  @IsString()
  @Matches(/^\d{2}$/, { message: 'mesPA deve estar no formato MM' })
  mesPA?: string;

  @IsOptional()
  @IsString()
  diaPA?: string;

  @IsOptional()
  @IsString()
  cnoAfericao?: string;

  @IsOptional()
  @IsString()
  numeroReciboEntrega?: string;

  @IsOptional()
  @IsString()
  numProcReclamatoria?: string;
}
