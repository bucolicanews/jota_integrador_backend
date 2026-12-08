import { Module } from '@nestjs/common';
import { AssinaturaXmlModule } from '../common/assinatura-xml/assinatura-xml.module';
import { CertificadosModule } from '../certificados/certificados.module';
import { EmpresasModule } from '../empresas/empresas.module';
import { NotasFiscaisModule } from '../notas-fiscais/notas-fiscais.module';
import { EnviarManifestacaoUseCase } from './aplicacao/casos-de-uso/enviar-manifestacao.usecase';
import { ObterStatusDistribuicaoDfeUseCase } from './aplicacao/casos-de-uso/obter-status-distribuicao-dfe.usecase';
import { ProcessarDocZipUseCase } from './aplicacao/casos-de-uso/processar-doc-zip.usecase';
import { RegistrarEventoRecebidoUseCase } from './aplicacao/casos-de-uso/registrar-evento-recebido.usecase';
import { SincronizarDistribuicaoDfeEmpresaUseCase } from './aplicacao/casos-de-uso/sincronizar-distribuicao-dfe-empresa.usecase';
import { SincronizarDistribuicaoDfeTodasEmpresasUseCase } from './aplicacao/casos-de-uso/sincronizar-distribuicao-dfe-todas-empresas.usecase';
import { DISTRIBUICAO_DFE_ESTADO_REPOSITORIO } from './aplicacao/portas/distribuicao-dfe-estado-repositorio.port';
import { DistribuicaoDfeController } from './apresentacao/distribuicao-dfe.controller';
import { DistribuicaoDfeEstadoRepositorioSupabase } from './infraestrutura/distribuicao-dfe-estado.repositorio.supabase';
import { DistribuicaoDfeSincronizacaoCron } from './infraestrutura/distribuicao-dfe-sincronizacao.cron';
import { DistribuicaoDfeSefazClient } from './infraestrutura/soap/distribuicao-dfe-sefaz.client';
import { RecepcaoEventoSefazClient } from './infraestrutura/soap/recepcao-evento-sefaz.client';

/**
 * Captura automática de NF-e/NFC-e de compra via SEFAZ (NFeDistribuicaoDFe +
 * NFeRecepcaoEvento4) -- segunda via de captura em PARALELO ao agente local
 * (NotasFiscaisModule/agente-notas-fiscais), nunca substitui. ProcessarDocZipUseCase
 * reaproveita IngerirNotaFiscalUseCase sem alteração (exportado por NotasFiscaisModule) --
 * dedupe por chave de acesso já cobre as duas fontes. CertificadosModule/EmpresasModule
 * pro acesso ao certificado próprio da empresa (Modo B, nunca o da Jota -- ver
 * DistribuicaoDfeSefazClient) e ao CNPJ/dados cadastrais. AssinaturaXmlModule pro
 * RSA-SHA1 da manifestação do destinatário.
 */
@Module({
  imports: [EmpresasModule, CertificadosModule, AssinaturaXmlModule, NotasFiscaisModule],
  controllers: [DistribuicaoDfeController],
  providers: [
    { provide: DISTRIBUICAO_DFE_ESTADO_REPOSITORIO, useClass: DistribuicaoDfeEstadoRepositorioSupabase },
    DistribuicaoDfeSefazClient,
    RecepcaoEventoSefazClient,
    EnviarManifestacaoUseCase,
    RegistrarEventoRecebidoUseCase,
    ProcessarDocZipUseCase,
    SincronizarDistribuicaoDfeEmpresaUseCase,
    SincronizarDistribuicaoDfeTodasEmpresasUseCase,
    ObterStatusDistribuicaoDfeUseCase,
    DistribuicaoDfeSincronizacaoCron,
  ],
})
export class DistribuicaoDfeSefazModule {}
