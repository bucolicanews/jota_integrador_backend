import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { AssinaturaAtivaInterceptor } from './assinaturas/apresentacao/interceptors/assinatura-ativa.interceptor';
import { validate } from './common/config/env.validation';
import { SupabaseModule } from './common/supabase/supabase.module';
import { RedisModule } from './common/redis/redis.module';
import { ModulosModule } from './common/modulos/modulos.module';
import { UsuarioSistemaModule } from './common/usuario-sistema/usuario-sistema.module';
import { AuditoriaModule } from './common/auditoria/auditoria.module';
import { CofreModule } from './common/cofre/cofre.module';
import { R2Module } from './common/r2/r2.module';
import { AuthModule } from './auth/auth.module';
import { EmpresasModule } from './empresas/empresas.module';
import { CadastroEmpresaModule } from './cadastro-empresa/cadastro-empresa.module';
import { ContadoresModule } from './contadores/contadores.module';
import { SerproModule } from './serpro/serpro.module';
import { CreditosModule } from './creditos/creditos.module';
import { CreditosContadorModule } from './creditos-contador/creditos-contador.module';
import { ProcuracoesModule } from './procuracoes/procuracoes.module';
import { CertificadosModule } from './certificados/certificados.module';
import { AssinaturasModule } from './assinaturas/assinaturas.module';
import { HonorariosModule } from './honorarios/honorarios.module';
import { CaixaPostalModule } from './caixa-postal/caixa-postal.module';
import { AuditoriaLogsModule } from './auditoria/auditoria.module';
import { PlanoDeContasModule } from './plano-de-contas/plano-de-contas.module';
import { LancamentosContabeisModule } from './lancamentos-contabeis/lancamentos-contabeis.module';
import { ConciliacaoBancariaModule } from './conciliacao-bancaria/conciliacao-bancaria.module';
import { ContasAPagarModule } from './contas-a-pagar/contas-a-pagar.module';
import { ContasAReceberModule } from './contas-a-receber/contas-a-receber.module';
import { PagamentosParcelaModule } from './pagamentos-parcela/pagamentos-parcela.module';
import { ClientesModule } from './clientes/clientes.module';
import { FornecedoresModule } from './fornecedores/fornecedores.module';
import { HistoricosModule } from './historicos/historicos.module';
import { RelatoriosModule } from './relatorios/relatorios.module';
import { ProtocolosModule } from './protocolos/protocolos.module';
import { TarefasModule } from './tarefas/tarefas.module';
import { LicencasModule } from './licencas/licencas.module';
import { BancosModule } from './bancos/bancos.module';
import { DescricoesExtratoModule } from './descricoes-extrato/descricoes-extrato.module';
import { IdentificadoresExtratoModule } from './identificadores-extrato/identificadores-extrato.module';
import { ContratosModule } from './contratos/contratos.module';
import { DocumentosSocietariosModule } from './documentos-societarios/documentos-societarios.module';
import { CustosSerproModule } from './custos-serpro/custos-serpro.module';
import { PlanosModule } from './planos/planos.module';
import { PlanosRevendaCreditosModule } from './planos-revenda-creditos/planos-revenda-creditos.module';
import { SuporteModule } from './suporte/suporte.module';
import { PontoEletronicoModule } from './ponto-eletronico/ponto-eletronico.module';
import { DasModule } from './das/das.module';
import { PainelFiscalModule } from './painel-fiscal/painel-fiscal.module';
import { PainelLicencasModule } from './painel-licencas/painel-licencas.module';
import { PainelFolhaModule } from './painel-folha/painel-folha.module';
import { CreditosAvulsosModule } from './creditos-avulsos/creditos-avulsos.module';
import { PlanosRevendaCreditosAvulsosModule } from './planos-revenda-creditos-avulsos/planos-revenda-creditos-avulsos.module';
import { SupabaseHooksModule } from './supabase-hooks/supabase-hooks.module';
import { NotasFiscaisModule } from './notas-fiscais/notas-fiscais.module';
import { NotasServicoModule } from './notas-servico/notas-servico.module';
import { EmissaoNfseModule } from './emissao-nfse/emissao-nfse.module';
import { DistribuicaoDfeSefazModule } from './distribuicao-dfe-sefaz/distribuicao-dfe-sefaz.module';
import { SpedContabilModule } from './sped-contabil/sped-contabil.module';
import { ApuracaoSimplesModule } from './apuracao-simples/apuracao-simples.module';
import { ConsultaCnpjModule } from './consulta-cnpj/consulta-cnpj.module';
import { EsocialModule } from './esocial/esocial.module';
import { FolhaPagamentoModule } from './folha-pagamento/folha-pagamento.module';
import { ConfiguracaoLancamentosPadraoModule } from './configuracao-lancamentos-padrao/configuracao-lancamentos-padrao.module';
import { AgenteComprovantesModule } from './agente-comprovantes/agente-comprovantes.module';
import { AgentesIaModule } from './agentes-ia/agentes-ia.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate,
      // `.env.local`, não `.env` -- o `.env` da raiz do repo tem notas do SERPRO (não é
      // config da aplicação, quebraria o parser aqui do mesmo jeito que quebrou o
      // Supabase CLI). Ver docs/SEGURANCA.md.
      envFilePath: '.env.local',
    }),
    // Rate limit geral da API -- 100 requisições/minuto (docs/SEGURANCA.md, POLITICAS.md
    // §13). Login em si não passa por aqui (ver nota em docs/SEGURANCA.md §8) -- isso
    // cobre os endpoints que o NestJS realmente expõe.
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }]),
    // Primeiro cron do sistema -- usado pelo módulo DAS (sincronização diária automática).
    ScheduleModule.forRoot(),
    SupabaseModule,
    RedisModule,
    ModulosModule,
    UsuarioSistemaModule,
    AuditoriaModule,
    CofreModule,
    R2Module,
    AuthModule,
    EmpresasModule,
    CadastroEmpresaModule,
    ContadoresModule,
    CreditosModule,
    CreditosContadorModule,
    SerproModule,
    ProcuracoesModule,
    CertificadosModule,
    AssinaturasModule,
    HonorariosModule,
    CaixaPostalModule,
    AuditoriaLogsModule,
    PlanoDeContasModule,
    LancamentosContabeisModule,
    ConciliacaoBancariaModule,
    ContasAPagarModule,
    ContasAReceberModule,
    PagamentosParcelaModule,
    ClientesModule,
    FornecedoresModule,
    HistoricosModule,
    RelatoriosModule,
    ProtocolosModule,
    TarefasModule,
    LicencasModule,
    BancosModule,
    DescricoesExtratoModule,
    IdentificadoresExtratoModule,
    ContratosModule,
    DocumentosSocietariosModule,
    CustosSerproModule,
    PlanosModule,
    PlanosRevendaCreditosModule,
    SuporteModule,
    PontoEletronicoModule,
    DasModule,
    PainelFiscalModule,
    PainelLicencasModule,
    PainelFolhaModule,
    CreditosAvulsosModule,
    PlanosRevendaCreditosAvulsosModule,
    SupabaseHooksModule,
    NotasFiscaisModule,
    NotasServicoModule,
    EmissaoNfseModule,
    DistribuicaoDfeSefazModule,
    SpedContabilModule,
    ApuracaoSimplesModule,
    ConsultaCnpjModule,
    EsocialModule,
    FolhaPagamentoModule,
    ConfiguracaoLancamentosPadraoModule,
    AgenteComprovantesModule,
    AgentesIaModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    // Global -- roda depois de todos os guards (SupabaseAuthGuard de cada controller já
    // populou req.usuario nesse ponto). Ver comentário completo no interceptor.
    { provide: APP_INTERCEPTOR, useClass: AssinaturaAtivaInterceptor },
  ],
})
export class AppModule {}
