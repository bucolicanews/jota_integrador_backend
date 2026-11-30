import { IsIn } from 'class-validator';

export class EfetuarLancamentoNfseDto {
  @IsIn(['avista', 'aprazo'])
  modoRecebimento: 'avista' | 'aprazo';
}
