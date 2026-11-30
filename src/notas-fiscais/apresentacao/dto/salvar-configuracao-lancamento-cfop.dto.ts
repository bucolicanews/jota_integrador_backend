import { IsNotEmpty, IsString, IsUUID, Matches } from 'class-validator';

export class SalvarConfiguracaoLancamentoCfopDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/^\d{4}$/, { message: 'cfop deve ter 4 dígitos' })
  cfop!: string;

  @IsUUID()
  contaDebitoId!: string;
}
