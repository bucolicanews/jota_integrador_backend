import { IsEmail } from 'class-validator';

export class EnviarEmailLinkPagamentoAssinaturaDto {
  @IsEmail()
  email!: string;
}
