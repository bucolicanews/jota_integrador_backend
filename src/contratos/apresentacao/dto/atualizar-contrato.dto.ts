import { Type } from 'class-transformer';
import { IsBoolean, IsObject, IsOptional, IsNumber, IsPositive, IsUUID, MinLength, ValidateNested } from 'class-validator';
import { ParcelamentoContratoDto } from './parcelamento-contrato.dto';

export class AtualizarContratoDto {
  // Exatamente um dos dois -- checado no UseCase (BadRequestException), decorators só
  // validam formato quando o campo vem preenchido. Mesma regra de CriarContratoDto.
  @IsOptional()
  @IsUUID()
  clienteId?: string;

  @IsOptional()
  @IsUUID()
  empresaContraparteId?: string;

  @MinLength(1)
  titulo!: string;

  @IsObject()
  valoresTagsManuais!: Record<string, string>;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  valorTotal?: number;

  // Obrigatório quando valorTotal é informado -- checado no UseCase.
  @IsOptional()
  @ValidateNested()
  @Type(() => ParcelamentoContratoDto)
  parcelamento?: ParcelamentoContratoDto;

  @IsOptional()
  @IsBoolean()
  incluirValorPlano?: boolean;

  @IsOptional()
  @IsBoolean()
  cobrancaBloqueioAutomatico?: boolean;
}
