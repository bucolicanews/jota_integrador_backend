import { Module } from '@nestjs/common';
import { ContadoresModule } from '../contadores/contadores.module';
import { CreditosModule } from '../creditos/creditos.module';
import { EmpresasModule } from '../empresas/empresas.module';
import { CreditosContadorController } from './apresentacao/creditos-contador.controller';

/** Rota admin "créditos do contador" -- resolve a empresa interna dele e delega pro CreditosModule (ver comentário em creditos-contador.controller.ts). */
@Module({
  imports: [ContadoresModule, EmpresasModule, CreditosModule],
  controllers: [CreditosContadorController],
})
export class CreditosContadorModule {}
