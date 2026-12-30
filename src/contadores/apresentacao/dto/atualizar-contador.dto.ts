import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class AtualizarContadorDto {
  @IsOptional()
  @MinLength(2)
  @MaxLength(200)
  nome?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  telefone?: string | null;

  @IsOptional()
  @IsEmail()
  email?: string;

  // Endereço do escritório -- usado nas tags EMPRESA_* quando a CONTRATADA de um
  // contrato é a empresa interna_contador deste contador (ver resolverDadosEmpresaParaTags).
  @IsOptional() @IsString() @MaxLength(10) cep?: string | null;
  @IsOptional() @IsString() @MaxLength(200) endereco?: string | null;
  @IsOptional() @IsString() @MaxLength(20) numero?: string | null;
  @IsOptional() @IsString() @MaxLength(100) complemento?: string | null;
  @IsOptional() @IsString() @MaxLength(100) bairro?: string | null;
  @IsOptional() @IsString() @MaxLength(100) cidade?: string | null;
  @IsOptional() @IsString() @MaxLength(2) estado?: string | null;
}
