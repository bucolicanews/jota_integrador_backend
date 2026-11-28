import { Module } from '@nestjs/common';
import { CertificadosModule } from '../certificados/certificados.module';
import { ClientesModule } from '../clientes/clientes.module';
import { CreditosModule } from '../creditos/creditos.module';
import { EmpresasModule } from '../empresas/empresas.module';
import { GeradorDanfseClient } from '../notas-servico/infraestrutura/gerador-danfse.client';
import { CadastrarServicoFiscalUseCase } from './aplicacao/casos-de-uso/cadastrar-servico-fiscal.usecase';
import { CancelarNfseUseCase } from './aplicacao/casos-de-uso/cancelar-nfse.usecase';
import { CriarRascunhoNfseUseCase } from './aplicacao/casos-de-uso/criar-rascunho-nfse.usecase';
import { CriarSerieUseCase } from './aplicacao/casos-de-uso/criar-serie.usecase';
import { EditarRascunhoNfseUseCase } from './aplicacao/casos-de-uso/editar-rascunho-nfse.usecase';
import { GerarDanfseNfseEmitidaUseCase } from './aplicacao/casos-de-uso/gerar-danfse-nfse-emitida.usecase';
import { ListarNfseEmitidasUseCase } from './aplicacao/casos-de-uso/listar-nfse-emitidas.usecase';
import { ListarServicosFiscaisUseCase } from './aplicacao/casos-de-uso/listar-servicos-fiscais.usecase';
import { ListarSeriesUseCase } from './aplicacao/casos-de-uso/listar-series.usecase';
import { ObterDetalheNfseEmitidaUseCase } from './aplicacao/casos-de-uso/obter-detalhe-nfse-emitida.usecase';
import { SubstituirNfseUseCase } from './aplicacao/casos-de-uso/substituir-nfse.usecase';
import { TransmitirNfseUseCase } from './aplicacao/casos-de-uso/transmitir-nfse.usecase';
import { EMPRESA_SERVICOS_FISCAIS_REPOSITORIO } from './aplicacao/portas/empresa-servicos-fiscais-repositorio.port';
import { NOTAS_FISCAIS_EMITIDAS_REPOSITORIO } from './aplicacao/portas/notas-fiscais-emitidas-repositorio.port';
import { SERIES_NUMERACAO_REPOSITORIO } from './aplicacao/portas/series-numeracao-repositorio.port';
import { EmissaoNfseController } from './apresentacao/emissao-nfse.controller';
import { EmpresaServicosFiscaisController } from './apresentacao/empresa-servicos-fiscais.controller';
import { SeriesRpsDpsController } from './apresentacao/series-rps-dps.controller';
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
  imports: [EmpresasModule, CertificadosModule, CreditosModule, ClientesModule],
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
  ],
})
export class EmissaoNfseModule {}
