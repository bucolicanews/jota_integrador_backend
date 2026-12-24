import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DasModule } from '../das/das.module';
import { EmpresasModule } from '../empresas/empresas.module';
import { SerproModule } from '../serpro/serpro.module';
import { ObterPainelFiscalUseCase } from './aplicacao/casos-de-uso/obter-painel-fiscal.usecase';
import { PainelFiscalController } from './apresentacao/painel-fiscal.controller';

@Module({
  imports: [EmpresasModule, DasModule, SerproModule, AuthModule],
  controllers: [PainelFiscalController],
  providers: [ObterPainelFiscalUseCase],
})
export class PainelFiscalModule {}
