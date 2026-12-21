import { IsBoolean, IsIn, IsInt, IsISO8601, IsNumber, IsObject, IsOptional, IsPositive, IsUUID, Min } from 'class-validator';

export class PreVisualizarContratoDto {
  @IsUUID()
  modeloId!: string;

  @IsUUID()
  clienteId!: string;

  @IsObject()
  valoresTagsManuais!: Record<string, string>;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  valorTotal?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  quantidadeParcelas?: number;

  @IsOptional()
  @IsIn(['unico', 'parcelar', 'repetir'])
  modo?: 'unico' | 'parcelar' | 'repetir';

  @IsOptional()
  @IsISO8601()
  primeiroVencimento?: string;

  @IsOptional()
  @IsBoolean()
  incluirValorPlano?: boolean;
}
