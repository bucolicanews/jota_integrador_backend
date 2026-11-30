import { IsOptional, IsUUID } from 'class-validator';

export class SalvarConfiguracaoLancamentosNfseDto {
  @IsUUID()
  contaAtivoId: string;

  @IsUUID()
  contaReceitaId: string;

  @IsOptional()
  @IsUUID()
  contaCaixaId?: string | null;
}
