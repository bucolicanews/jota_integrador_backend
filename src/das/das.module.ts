import { forwardRef, Module } from '@nestjs/common';
import { ApuracaoSimplesModule } from '../apuracao-simples/apuracao-simples.module';
import { BancosModule } from '../bancos/bancos.module';
import { AssinaturaXmlModule } from '../common/assinatura-xml/assinatura-xml.module';
import { CertificadosModule } from '../certificados/certificados.module';
import { ContasAPagarModule } from '../contas-a-pagar/contas-a-pagar.module';
import { CreditosModule } from '../creditos/creditos.module';
import { EmpresasModule } from '../empresas/empresas.module';
import { LancamentosContabeisModule } from '../lancamentos-contabeis/lancamentos-contabeis.module';
import { PlanoDeContasModule } from '../plano-de-contas/plano-de-contas.module';
import { PlanosModule } from '../planos/planos.module';
import { SerproModule } from '../serpro/serpro.module';
import { GerarSegundaViaDasUseCase } from './aplicacao/casos-de-uso/gerar-segunda-via-das.usecase';
import { ListarDasUseCase } from './aplicacao/casos-de-uso/listar-das.usecase';
import { ObterUrlPdfDasUseCase } from './aplicacao/casos-de-uso/obter-url-pdf-das.usecase';
import { ObterUrlReciboDasUseCase } from './aplicacao/casos-de-uso/obter-url-recibo-das.usecase';
import { ObterUrlDeclaracaoDasUseCase } from './aplicacao/casos-de-uso/obter-url-declaracao-das.usecase';
import { EstimarSincronizacaoDasUseCase } from './aplicacao/casos-de-uso/estimar-sincronizacao-das.usecase';
import { SincronizarDasEmpresaUseCase } from './aplicacao/casos-de-uso/sincronizar-das-empresa.usecase';
import { SincronizarDasTodasEmpresasUseCase } from './aplicacao/casos-de-uso/sincronizar-das-todas-empresas.usecase';
import { VerificarCotaIncluidaUseCase } from './aplicacao/casos-de-uso/verificar-cota-incluida.usecase';
import { BuscarConfiguracaoLancamentosDasUseCase } from './aplicacao/casos-de-uso/buscar-configuracao-lancamentos-das.usecase';
import { SalvarConfiguracaoLancamentosDasUseCase } from './aplicacao/casos-de-uso/salvar-configuracao-lancamentos-das.usecase';
import { ListarDasPendentesBaixaUseCase } from './aplicacao/casos-de-uso/listar-das-pendentes-baixa.usecase';
import { ResolverBaixaDasUseCase } from './aplicacao/casos-de-uso/resolver-baixa-das.usecase';
import { GerarProvisaoDasUseCase } from './aplicacao/casos-de-uso/gerar-provisao-das.usecase';
import { GerarProvisaoManualDasUseCase } from './aplicacao/casos-de-uso/gerar-provisao-manual-das.usecase';
import { ChamarServicoSerproComCreditoService } from './aplicacao/casos-de-uso/chamar-servico-serpro-com-credito.service';
import { TransmitirDeclaracaoPgdasdUseCase } from './aplicacao/casos-de-uso/transmitir-declaracao-pgdasd.usecase';
import { ConsultarUltimaDeclaracaoPgdasdUseCase } from './aplicacao/casos-de-uso/consultar-ultima-declaracao-pgdasd.usecase';
import { GerarDasCodigoBarrasMeiUseCase } from './aplicacao/casos-de-uso/gerar-das-codigo-barras-mei.usecase';
import { AtualizarBeneficioMeiUseCase } from './aplicacao/casos-de-uso/atualizar-beneficio-mei.usecase';
import { ConsultarDividaAtivaMeiUseCase } from './aplicacao/casos-de-uso/consultar-divida-ativa-mei.usecase';
import { EmitirComprovanteArrecadacaoUseCase } from './aplicacao/casos-de-uso/emitir-comprovante-arrecadacao.usecase';
import { ContarDocumentosArrecadacaoUseCase } from './aplicacao/casos-de-uso/contar-documentos-arrecadacao.usecase';
import { ListarHistoricoConsultasUseCase } from './aplicacao/casos-de-uso/listar-historico-consultas.usecase';
import { TransmitirDeclaracaoDasnSimeiUseCase } from './aplicacao/casos-de-uso/transmitir-declaracao-dasnsimei.usecase';
import { ConsultarUltimaDeclaracaoDasnSimeiUseCase } from './aplicacao/casos-de-uso/consultar-ultima-declaracao-dasnsimei.usecase';
import { EmitirDasExcessoDasnSimeiUseCase } from './aplicacao/casos-de-uso/emitir-das-excesso-dasnsimei.usecase';
import { ListarPedidosParcelamentoMeiUseCase } from './aplicacao/casos-de-uso/listar-pedidos-parcelamento-mei.usecase';
import { ListarParcelasParaGerarMeiUseCase } from './aplicacao/casos-de-uso/listar-parcelas-para-gerar-mei.usecase';
import { ConsultarParcelamentoMeiUseCase } from './aplicacao/casos-de-uso/consultar-parcelamento-mei.usecase';
import { ConsultarDetalhePagamentoParcelaMeiUseCase } from './aplicacao/casos-de-uso/consultar-detalhe-pagamento-parcela-mei.usecase';
import { GerarDasParcelamentoMeiUseCase } from './aplicacao/casos-de-uso/gerar-das-parcelamento-mei.usecase';
import { TransmitirDeclaracaoDefisUseCase } from './aplicacao/casos-de-uso/transmitir-declaracao-defis.usecase';
import { ConsultarDeclaracoesDefisUseCase } from './aplicacao/casos-de-uso/consultar-declaracoes-defis.usecase';
import { ConsultarUltimaDeclaracaoReciboDefisUseCase } from './aplicacao/casos-de-uso/consultar-ultima-declaracao-recibo-defis.usecase';
import { ConsultarDeclaracaoReciboDefisUseCase } from './aplicacao/casos-de-uso/consultar-declaracao-recibo-defis.usecase';
import { GerarGuiaDctfwebUseCase } from './aplicacao/casos-de-uso/gerar-guia-dctfweb.usecase';
import { ConsultarReciboDctfwebUseCase } from './aplicacao/casos-de-uso/consultar-recibo-dctfweb.usecase';
import { ConsultarDeclaracaoCompletaDctfwebUseCase } from './aplicacao/casos-de-uso/consultar-declaracao-completa-dctfweb.usecase';
import { ConsultarXmlDeclaracaoDctfwebUseCase } from './aplicacao/casos-de-uso/consultar-xml-declaracao-dctfweb.usecase';
import { TransmitirDeclaracaoDctfwebUseCase } from './aplicacao/casos-de-uso/transmitir-declaracao-dctfweb.usecase';
import { DAS_REPOSITORIO } from './aplicacao/portas/das-repositorio.port';
import { DasController } from './apresentacao/das.controller';
import { DasSincronizacaoCron } from './infraestrutura/das-sincronizacao.cron';
import { DasRepositorioSupabase } from './infraestrutura/das.repositorio.supabase';
import { StorageDasService } from './infraestrutura/storage-das.service';

@Module({
  // EmpresasModule -- posse + listagem por regime (cron). CreditosModule -- débito/estorno.
  // SerproModule -- gateway HTTP, checagem de acesso e log de consultas, mesma infra de caixa-postal/CCMEI.
  // PlanosModule -- cota de consultas incluída no plano (VerificarCotaIncluidaUseCase mora
  // aqui, não em planos/, porque PlanosModule->SerproModule formaria ciclo via AssinaturasModule).
  // LancamentosContabeisModule/PlanoDeContasModule/BancosModule -- baixa automática do DAS
  // (lançamento direto, validação de conta, resolução de caixa/banco). ContasAPagarModule
  // -- provisão automática do DAS, que agora é uma conta a pagar de verdade (ver
  // GerarProvisaoDasUseCase), não mais um lançamento direto.
  imports: [
    EmpresasModule,
    CreditosModule,
    SerproModule,
    PlanosModule,
    CertificadosModule,
    AssinaturaXmlModule,
    forwardRef(() => LancamentosContabeisModule),
    forwardRef(() => PlanoDeContasModule),
    forwardRef(() => BancosModule),
    forwardRef(() => ContasAPagarModule),
    ApuracaoSimplesModule,
  ],
  controllers: [DasController],
  providers: [
    { provide: DAS_REPOSITORIO, useClass: DasRepositorioSupabase },
    StorageDasService,
    SincronizarDasEmpresaUseCase,
    EstimarSincronizacaoDasUseCase,
    SincronizarDasTodasEmpresasUseCase,
    VerificarCotaIncluidaUseCase,
    ListarDasUseCase,
    ObterUrlPdfDasUseCase,
    ObterUrlReciboDasUseCase,
    ObterUrlDeclaracaoDasUseCase,
    GerarSegundaViaDasUseCase,
    BuscarConfiguracaoLancamentosDasUseCase,
    SalvarConfiguracaoLancamentosDasUseCase,
    ListarDasPendentesBaixaUseCase,
    ResolverBaixaDasUseCase,
    GerarProvisaoDasUseCase,
    GerarProvisaoManualDasUseCase,
    ChamarServicoSerproComCreditoService,
    TransmitirDeclaracaoPgdasdUseCase,
    ConsultarUltimaDeclaracaoPgdasdUseCase,
    GerarDasCodigoBarrasMeiUseCase,
    AtualizarBeneficioMeiUseCase,
    ConsultarDividaAtivaMeiUseCase,
    EmitirComprovanteArrecadacaoUseCase,
    ContarDocumentosArrecadacaoUseCase,
    ListarHistoricoConsultasUseCase,
    TransmitirDeclaracaoDasnSimeiUseCase,
    ConsultarUltimaDeclaracaoDasnSimeiUseCase,
    EmitirDasExcessoDasnSimeiUseCase,
    ListarPedidosParcelamentoMeiUseCase,
    ListarParcelasParaGerarMeiUseCase,
    ConsultarParcelamentoMeiUseCase,
    ConsultarDetalhePagamentoParcelaMeiUseCase,
    GerarDasParcelamentoMeiUseCase,
    TransmitirDeclaracaoDefisUseCase,
    ConsultarDeclaracoesDefisUseCase,
    ConsultarUltimaDeclaracaoReciboDefisUseCase,
    ConsultarDeclaracaoReciboDefisUseCase,
    GerarGuiaDctfwebUseCase,
    ConsultarReciboDctfwebUseCase,
    ConsultarDeclaracaoCompletaDctfwebUseCase,
    ConsultarXmlDeclaracaoDctfwebUseCase,
    TransmitirDeclaracaoDctfwebUseCase,
    DasSincronizacaoCron,
  ],
  // DAS_REPOSITORIO exportado pro módulo configuracao-lancamentos-padrao (aplicar o
  // mapeamento-padrão ao semear um plano de contas novo).
  exports: [DAS_REPOSITORIO],
})
export class DasModule {}
