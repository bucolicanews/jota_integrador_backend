import { Module } from '@nestjs/common';
import { AssinaturaXmlModule } from '../common/assinatura-xml/assinatura-xml.module';
import { CertificadosModule } from '../certificados/certificados.module';
import { ClientesModule } from '../clientes/clientes.module';
import { ContasAReceberModule } from '../contas-a-receber/contas-a-receber.module';
import { CreditosModule } from '../creditos/creditos.module';
import { EmpresasModule } from '../empresas/empresas.module';
import { LancamentosContabeisModule } from '../lancamentos-contabeis/lancamentos-contabeis.module';
import { GeradorDanfseClient } from '../notas-servico/infraestrutura/gerador-danfse.client';
import { PlanoDeContasModule } from '../plano-de-contas/plano-de-contas.module';
import { BuscarConfiguracaoLancamentosNfseUseCase } from './aplicacao/casos-de-uso/buscar-configuracao-lancamentos-nfse.usecase';
import { CadastrarServicoFiscalUseCase } from './aplicacao/casos-de-uso/cadastrar-servico-fiscal.usecase';
import { CancelarNfseUseCase } from './aplicacao/casos-de-uso/cancelar-nfse.usecase';
import { ConfirmarImportacaoLoteNfseUseCase } from './aplicacao/casos-de-uso/confirmar-importacao-lote-nfse.usecase';
import { CriarRascunhoNfseUseCase } from './aplicacao/casos-de-uso/criar-rascunho-nfse.usecase';
import { CriarSerieUseCase } from './aplicacao/casos-de-uso/criar-serie.usecase';
import { EditarRascunhoNfseUseCase } from './aplicacao/casos-de-uso/editar-rascunho-nfse.usecase';
import { EfetuarLancamentoNfseUseCase } from './aplicacao/casos-de-uso/efetuar-lancamento-nfse.usecase';
import { ExcluirConciliacaoNfseUseCase } from './aplicacao/casos-de-uso/excluir-conciliacao-nfse.usecase';
import { GerarDanfseNfseEmitidaUseCase } from './aplicacao/casos-de-uso/gerar-danfse-nfse-emitida.usecase';
import { ListarNfseEmitidasUseCase } from './aplicacao/casos-de-uso/listar-nfse-emitidas.usecase';
import { ListarServicosFiscaisUseCase } from './aplicacao/casos-de-uso/listar-servicos-fiscais.usecase';
import { ListarSeriesUseCase } from './aplicacao/casos-de-uso/listar-series.usecase';
import { ObterDetalheNfseEmitidaUseCase } from './aplicacao/casos-de-uso/obter-detalhe-nfse-emitida.usecase';
import { ObterUrlXmlNfseEmitidaUseCase } from './aplicacao/casos-de-uso/obter-url-xml-nfse-emitida.usecase';
import { PreVisualizarImportacaoLoteNfseUseCase } from './aplicacao/casos-de-uso/pre-visualizar-importacao-lote-nfse.usecase';
import { SalvarConfiguracaoLancamentosNfseUseCase } from './aplicacao/casos-de-uso/salvar-configuracao-lancamentos-nfse.usecase';
import { SubstituirNfseUseCase } from './aplicacao/casos-de-uso/substituir-nfse.usecase';
import { TransmitirNfseUseCase } from './aplicacao/casos-de-uso/transmitir-nfse.usecase';
import { EMPRESA_SERVICOS_FISCAIS_REPOSITORIO } from './aplicacao/portas/empresa-servicos-fiscais-repositorio.port';
import { NOTAS_FISCAIS_EMITIDAS_REPOSITORIO } from './aplicacao/portas/notas-fiscais-emitidas-repositorio.port';
import { SERIES_NUMERACAO_REPOSITORIO } from './aplicacao/portas/series-numeracao-repositorio.port';
import { EmissaoNfseController } from './apresentacao/emissao-nfse.controller';
import { EmpresaServicosFiscaisController } from './apresentacao/empresa-servicos-fiscais.controller';
import { SeriesRpsDpsController } from './apresentacao/series-rps-dps.controller';
import { GerarLancamentoNfseEmitidaService } from './dominio/gerar-lancamento-nfse-emitida.service';
import { AdnTransmissorClient } from './infraestrutura/adn-transmissor.client';
import { AssinadorXmlDpsService } from './infraestrutura/assinador-xml-dps.service';
import { EmpresaServicosFiscaisRepositorioSupabase } from './infraestrutura/empresa-servicos-fiscais.repositorio.supabase';
import { NotasFiscaisEmitidasRepositorioSupabase } from './infraestrutura/notas-fiscais-emitidas.repositorio.supabase';
import { SeriesNumeracaoRepositorioSupabase } from './infraestrutura/series-numeracao.repositorio.supabase';
import { StorageNfseEmitidaService } from './infraestrutura/storage-nfse-emitida.service';

// Módulo de EMISSÃO de NFS-e completo (Fases 1-9, ver plano em
// C:\Users\jotac\.claude\plans\graceful-leaping-kahan.md) -- falta só Fase 10 (docs/e2e).
// GeradorDanfseClient duplicado aqui (não exportado por NotasServicoModule) -- é stateless
// (só ConfigService), registrar de novo é mais simples que tocar outro módulo pra exportar.
@Module({
  // CertificadosModule exporta CERTIFICADOS_REPOSITORIO (buscarRefsAtivoPorEmpresa) --
  // CofreCertificadosService não precisa de import, CofreModule é @Global(). CreditosModule
  // exporta CREDITOS_REPOSITORIO/EstornarCreditosUseCase/ObterPrecoServicoUseCase.
  // ContasAReceberModule/PlanoDeContasModule -- GerarLancamentoNfseEmitidaService (lançamento
  // automático na emissão) e validação das contas na config de lançamentos. Mesmo padrão de
  // NotasFiscaisModule.
  imports: [EmpresasModule, CertificadosModule, AssinaturaXmlModule, CreditosModule, ClientesModule, ContasAReceberModule, PlanoDeContasModule, LancamentosContabeisModule],
  controllers: [EmpresaServicosFiscaisController, SeriesRpsDpsController, EmissaoNfseController],
  providers: [
    { provide: EMPRESA_SERVICOS_FISCAIS_REPOSITORIO, useClass: EmpresaServicosFiscaisRepositorioSupabase },
    { provide: SERIES_NUMERACAO_REPOSITORIO, useClass: SeriesNumeracaoRepositorioSupabase },
    { provide: NOTAS_FISCAIS_EMITIDAS_REPOSITORIO, useClass: NotasFiscaisEmitidasRepositorioSupabase },
    CadastrarServicoFiscalUseCase,
    ListarServicosFiscaisUseCase,
    CriarSerieUseCase,
    ListarSeriesUseCase,
    AssinadorXmlDpsService,
    AdnTransmissorClient,
    StorageNfseEmitidaService,
    CriarRascunhoNfseUseCase,
    EditarRascunhoNfseUseCase,
    TransmitirNfseUseCase,
    CancelarNfseUseCase,
    SubstituirNfseUseCase,
    ListarNfseEmitidasUseCase,
    ObterDetalheNfseEmitidaUseCase,
    GerarDanfseNfseEmitidaUseCase,
    GeradorDanfseClient,
    GerarLancamentoNfseEmitidaService,
    EfetuarLancamentoNfseUseCase,
    BuscarConfiguracaoLancamentosNfseUseCase,
    SalvarConfiguracaoLancamentosNfseUseCase,
    PreVisualizarImportacaoLoteNfseUseCase,
    ConfirmarImportacaoLoteNfseUseCase,
    ExcluirConciliacaoNfseUseCase,
    ObterUrlXmlNfseEmitidaUseCase,
  ],
  // NOTAS_FISCAIS_EMITIDAS_REPOSITORIO exportado pro módulo configuracao-lancamentos-padrao
  // (aplicar o mapeamento-padrão ao semear um plano de contas novo).
  exports: [NOTAS_FISCAIS_EMITIDAS_REPOSITORIO],
})
export class EmissaoNfseModule {}
