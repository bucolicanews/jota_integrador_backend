import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { EmpresasModule } from '../empresas/empresas.module';
import { TarefasModule } from '../tarefas/tarefas.module';
import { AtualizarLicencaUseCase } from './aplicacao/casos-de-uso/atualizar-licenca.usecase';
import { CriarLicencaUseCase } from './aplicacao/casos-de-uso/criar-licenca.usecase';
import { ExcluirLicencaUseCase } from './aplicacao/casos-de-uso/excluir-licenca.usecase';
import { ListarGeracoesLicencaUseCase } from './aplicacao/casos-de-uso/listar-geracoes-licenca.usecase';
import { ListarLicencasComStatusUseCase } from './aplicacao/casos-de-uso/listar-licencas-com-status.usecase';
import { ListarLicencasUseCase } from './aplicacao/casos-de-uso/listar-licencas.usecase';
import { ObterDashboardLicencasUseCase } from './aplicacao/casos-de-uso/obter-dashboard-licencas.usecase';
import { LICENCAS_REPOSITORIO } from './aplicacao/portas/licencas-repositorio.port';
import { LicencasController } from './apresentacao/licencas.controller';
import { EmailLicencaVencimentoService } from './infraestrutura/email-licenca-vencimento.service';
import { LicencasRecorrenciaCron } from './infraestrutura/licencas-recorrencia.cron';
import { LicencasRepositorioSupabase } from './infraestrutura/licencas.repositorio.supabase';

@Module({
  imports: [EmpresasModule, TarefasModule, AuthModule],
  controllers: [LicencasController],
  providers: [
    { provide: LICENCAS_REPOSITORIO, useClass: LicencasRepositorioSupabase },
    EmailLicencaVencimentoService,
    LicencasRecorrenciaCron,
    CriarLicencaUseCase,
    ListarLicencasUseCase,
    AtualizarLicencaUseCase,
    ExcluirLicencaUseCase,
    ListarGeracoesLicencaUseCase,
    ObterDashboardLicencasUseCase,
    ListarLicencasComStatusUseCase,
  ],
  // ListarLicencasComStatusUseCase exportado pro módulo painel-licencas reaproveitar
  // (agrega própria+carteira sem duplicar a lógica de status por licença).
  exports: [ListarLicencasComStatusUseCase],
})
export class LicencasModule {}
