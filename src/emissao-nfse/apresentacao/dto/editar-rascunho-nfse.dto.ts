import { IsNotEmpty, IsNumber, IsOptional, IsString, IsUUID, Matches, Min, ValidateIf } from 'class-validator';

/** Igual a EmitirNfseDto, sem `serie` -- série e número já foram reservados na criação do rascunho, nunca mudam numa edição. */
export class EditarRascunhoNfseDto {
  @IsString()
  @IsNotEmpty()
  codigoTributacaoNacional: string;

  @IsOptional()
  @IsUUID()
  tomadorClienteId?: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'dataCompetencia deve ser AAAA-MM-DD' })
  dataCompetencia: string;

  @IsNumber()
  @Min(0.01)
  valorServico: number;

  @ValidateIf((dto: EditarRascunhoNfseDto) => !dto.tomadorCpf)
  @IsString()
  @IsOptional()
  tomadorCnpj?: string | null;

  @ValidateIf((dto: EditarRascunhoNfseDto) => !dto.tomadorCnpj)
  @IsString()
  @IsOptional()
  tomadorCpf?: string | null;

  @IsOptional()
  @IsString()
  tomadorNome?: string | null;
}
