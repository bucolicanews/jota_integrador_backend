import { IsBoolean, IsOptional, IsUUID } from 'class-validator';

export class SalvarConfiguracaoAgenteDto {
  @IsOptional()
  @IsUUID()
  contaCaixaBancoPadraoId?: string | null;

  @IsBoolean()
  ativo!: boolean;
}
