import { IsEmail, IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { TipoPessoaCliente } from '../../dominio/cliente';

export class CriarClienteDto {
  @MinLength(1)
  @MaxLength(200)
  nome!: string;

  // Só preenchido pela ponte "Virar cliente" (empresa.id já conhecido no momento da
  // criação) -- nunca exposto em AtualizarClienteDto, pra não virar um jeito de religar o
  // vínculo depois de criado sem passar pelas pontes de verdade.
  @IsOptional()
  @IsUUID()
  empresaVinculadaId?: string;

  @IsOptional() @IsString() @MaxLength(200) razaoSocial?: string;
  @IsOptional() @IsString() @MaxLength(20) documento?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsString() @MaxLength(20) telefone?: string;
  @IsOptional() @IsString() @MaxLength(10) cep?: string;
  @IsOptional() @IsString() @MaxLength(200) endereco?: string;
  @IsOptional() @IsString() @MaxLength(20) numero?: string;
  @IsOptional() @IsString() @MaxLength(100) complemento?: string;
  @IsOptional() @IsString() @MaxLength(100) bairro?: string;
  @IsOptional() @IsString() @MaxLength(100) cidade?: string;
  @IsOptional() @IsString() @MaxLength(2) estado?: string;

  @IsOptional() @IsIn(['fisica', 'juridica']) tipoPessoa?: TipoPessoaCliente;
  @IsOptional() @IsString() @MaxLength(200) socioNome?: string;
  @IsOptional() @IsString() @MaxLength(20) socioDocumento?: string;
}
