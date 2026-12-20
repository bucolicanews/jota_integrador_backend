import { Module } from '@nestjs/common';
import { AssinaturasModule } from '../assinaturas/assinaturas.module';
import { CertificadosModule } from '../certificados/certificados.module';
import { CreditosModule } from '../creditos/creditos.module';
import { EmpresasModule } from '../empresas/empresas.module';
import { ConsultarCcmeiUseCase } from './aplicacao/casos-de-uso/consultar-ccmei.usecase';
import { ObterUrlCcmeiUseCase } from './aplicacao/casos-de-uso/obter-url-ccmei.usecase';
import { EmitirCcmeiUseCase } from './aplicacao/casos-de-uso/emitir-ccmei.usecase';
import { TestarConexaoSerproUseCase } from './aplicacao/casos-de-uso/testar-conexao-serpro.usecase';
import { CCMEI_REPOSITORIO } from './aplicacao/portas/ccmei-repositorio.port';
import { CONSULTAS_SERPRO_REPOSITORIO } from './aplicacao/portas/consultas-serpro-repositorio.port';
import { HISTORICO_CONSULTAS_SERVICO } from './aplicacao/portas/historico-consultas-servico.port';
import { SERPRO_GATEWAY } from './aplicacao/portas/serpro-gateway.port';
import { VERIFICAR_ACESSO_SERPRO } from './aplicacao/portas/verificar-acesso-serpro.port';
import { SerproController } from './apresentacao/serpro.controller';
import { TestarConexaoSerproController } from './apresentacao/testar-conexao-serpro.controller';
import { CcmeiRepositorioSupabase } from './infraestrutura/ccmei.repositorio.supabase';
import { ConsultasSerproRepositorioSupabase } from './infraestrutura/consultas-serpro.repositorio.supabase';
import { HistoricoConsultasServicoRepositorioSupabase } from './infraestrutura/historico-consultas-servico.repositorio.supabase';
import { SerproAuthService } from './infraestrutura/serpro-auth.service';
import { SerproGatewayHttp } from './infraestrutura/serpro-gateway.http';
import { StorageCcmeiService } from './infraestrutura/storage-ccmei.service';
import { StorageHistoricoConsultasService } from './infraestrutura/storage-historico-consultas.service';
import { VerificarAcessoSerproSupabase } from './infraestrutura/verificar-acesso-serpro.supabase';

@Module({
  imports: [
    EmpresasModule, // EMPRESAS_REPOSITORIO -- resolver CNPJ/contadorId da empresa consultada
    CreditosModule, // DebitarCreditosUseCase/EstornarCreditosUseCase -- pagar pela consulta
    AssinaturasModule, // ASSINATURAS_REPOSITORIO -- gate "empresa tem plano ativo?" antes de debitar
    CertificadosModule, // CERTIFICADOS_REPOSITORIO -- SerproAuthService resolve o certificado de empresas em Modo B
  ],
  controllers: [SerproController, TestarConexaoSerproController],
  providers: [
    SerproAuthService,
    { provide: SERPRO_GATEWAY, useClass: SerproGatewayHttp },
    { provide: VERIFICAR_ACESSO_SERPRO, useClass: VerificarAcessoSerproSupabase },
    { provide: CONSULTAS_SERPRO_REPOSITORIO, useClass: ConsultasSerproRepositorioSupabase },
    { provide: CCMEI_REPOSITORIO, useClass: CcmeiRepositorioSupabase },
    { provide: HISTORICO_CONSULTAS_SERVICO, useClass: HistoricoConsultasServicoRepositorioSupabase },
    StorageCcmeiService,
    StorageHistoricoConsultasService,
    ConsultarCcmeiUseCase,
    ObterUrlCcmeiUseCase,
    EmitirCcmeiUseCase,
    TestarConexaoSerproUseCase,
  ],
  // Exportados pra caixa_postal/ reusar a mesma checagem de acesso + gateway + log de
  // consultas -- nenhum outro módulo SERPRO deveria reimplementar isso. ASSINATURAS_REPOSITORIO
  // repassado (passthrough) pelo mesmo motivo -- caixa-postal/ também debita crédito.
  // HISTORICO_CONSULTAS_SERVICO/StorageHistoricoConsultasService -- usados por das/ pros
  // 6 serviços de gap (CONSULTIMADECREC14 etc), mesma lógica de não duplicar storage.
  exports: [SERPRO_GATEWAY, VERIFICAR_ACESSO_SERPRO, CONSULTAS_SERPRO_REPOSITORIO, HISTORICO_CONSULTAS_SERVICO, StorageHistoricoConsultasService, AssinaturasModule],
})
export class SerproModule {}
