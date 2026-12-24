import { Module } from '@nestjs/common';
import { EmpresasModule } from '../empresas/empresas.module';
import { LicencasModule } from '../licencas/licencas.module';
import { ObterPainelLicencasUseCase } from './aplicacao/casos-de-uso/obter-painel-licencas.usecase';
import { PainelLicencasController } from './apresentacao/painel-licencas.controller';

@Module({
  imports: [EmpresasModule, LicencasModule],
  controllers: [PainelLicencasController],
  providers: [ObterPainelLicencasUseCase],
})
export class PainelLicencasModule {}
