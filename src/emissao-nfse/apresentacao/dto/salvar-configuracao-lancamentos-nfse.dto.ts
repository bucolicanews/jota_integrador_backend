import { IsUUID } from 'class-validator';

export class SalvarConfiguracaoLancamentosNfseDto {
  @IsUUID()
  contaAtivoId: string;

  @IsUUID()
  contaReceitaId: string;
}
