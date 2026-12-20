import { Module } from '@nestjs/common';
import { ContadoresModule } from '../contadores/contadores.module';
import { CreditarCreditosContadorUseCase } from './aplicacao/casos-de-uso/creditar-creditos-contador.usecase';
import { DebitarCreditosContadorUseCase } from './aplicacao/casos-de-uso/debitar-creditos-contador.usecase';
import { ListarMovimentosContadorUseCase } from './aplicacao/casos-de-uso/listar-movimentos-contador.usecase';
import { ObterSaldoContadorUseCase } from './aplicacao/casos-de-uso/obter-saldo-contador.usecase';
import { CREDITOS_CONTADOR_REPOSITORIO } from './aplicacao/portas/creditos-contador-repositorio.port';
import { CreditosContadorController } from './apresentacao/creditos-contador.controller';
import { CreditosContadorRepositorioSupabase } from './infraestrutura/creditos-contador.repositorio.supabase';

@Module({
  imports: [ContadoresModule],
  controllers: [CreditosContadorController],
  providers: [
    { provide: CREDITOS_CONTADOR_REPOSITORIO, useClass: CreditosContadorRepositorioSupabase },
    ObterSaldoContadorUseCase,
    ListarMovimentosContadorUseCase,
    CreditarCreditosContadorUseCase,
    DebitarCreditosContadorUseCase,
  ],
})
export class CreditosContadorModule {}
