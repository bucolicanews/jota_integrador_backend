import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { EmpresasModule } from '../empresas/empresas.module';
import { EsocialModule } from '../esocial/esocial.module';
import { FolhaPagamentoModule } from '../folha-pagamento/folha-pagamento.module';
import { ObterPainelFolhaUseCase } from './aplicacao/casos-de-uso/obter-painel-folha.usecase';
import { PainelFolhaController } from './apresentacao/painel-folha.controller';

@Module({
  imports: [EmpresasModule, FolhaPagamentoModule, EsocialModule, AuthModule],
  controllers: [PainelFolhaController],
  providers: [ObterPainelFolhaUseCase],
})
export class PainelFolhaModule {}
