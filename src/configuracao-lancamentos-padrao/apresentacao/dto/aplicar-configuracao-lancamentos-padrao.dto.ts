import { IsIn } from 'class-validator';
import { ModeloPlanoContas } from '../../../plano-de-contas/dominio/modelos-plano-contas';

const MODELOS_PLANO_CONTAS: ModeloPlanoContas[] = ['comercio', 'servico', 'misto', 'terceiro_setor', 'fabrica'];

export class AplicarConfiguracaoLancamentosPadraoDto {
  @IsIn(MODELOS_PLANO_CONTAS)
  modelo!: ModeloPlanoContas;
}
