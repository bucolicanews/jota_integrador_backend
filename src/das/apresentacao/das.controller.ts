import { BadRequestException, Body, Controller, ForbiddenException, Get, Inject, NotFoundException, Param, ParseUUIDPipe, Post, Put, Query, UseGuards } from '@nestjs/common';
import { UsuarioAtual } from '../../auth/apresentacao/decorators/usuario-atual.decorator';
import { PapeisGuard } from '../../auth/apresentacao/guards/papeis.guard';
import { SupabaseAuthGuard } from '../../auth/apresentacao/guards/supabase-auth.guard';
import { UsuarioAutenticado } from '../../auth/apresentacao/tipos/requisicao-autenticada';
import { Papel } from '../../auth/dominio/papel';
import { ExigirModulo } from '../../common/modulos/exigir-modulo.decorator';
import { ModulosGuard } from '../../common/modulos/modulos.guard';
import { EMPRESAS_REPOSITORIO, Empresa, EmpresasRepositorioPort } from '../../empresas/aplicacao/portas/empresas-repositorio.port';
import { DasItem } from '../dominio/das';
import { ConfiguracaoLancamentosDas } from '../aplicacao/portas/das-repositorio.port';
import { DasListado, ListarDasUseCase } from '../aplicacao/casos-de-uso/listar-das.usecase';
import { GerarSegundaViaDasUseCase, ResultadoSegundaViaDas } from '../aplicacao/casos-de-uso/gerar-segunda-via-das.usecase';
import { ObterUrlPdfDasUseCase } from '../aplicacao/casos-de-uso/obter-url-pdf-das.usecase';
import { ObterUrlReciboDasUseCase } from '../aplicacao/casos-de-uso/obter-url-recibo-das.usecase';
import { ObterUrlDeclaracaoDasUseCase } from '../aplicacao/casos-de-uso/obter-url-declaracao-das.usecase';
import { EstimarSincronizacaoDasUseCase, ResultadoEstimativa } from '../aplicacao/casos-de-uso/estimar-sincronizacao-das.usecase';
import { SincronizarDasEmpresaUseCase } from '../aplicacao/casos-de-uso/sincronizar-das-empresa.usecase';
import { BuscarConfiguracaoLancamentosDasUseCase } from '../aplicacao/casos-de-uso/buscar-configuracao-lancamentos-das.usecase';
import { SalvarConfiguracaoLancamentosDasUseCase } from '../aplicacao/casos-de-uso/salvar-configuracao-lancamentos-das.usecase';
import { ListarDasPendentesBaixaUseCase } from '../aplicacao/casos-de-uso/listar-das-pendentes-baixa.usecase';
import { ResolverBaixaDasUseCase } from '../aplicacao/casos-de-uso/resolver-baixa-das.usecase';
import { GerarProvisaoManualDasUseCase } from '../aplicacao/casos-de-uso/gerar-provisao-manual-das.usecase';
import { GerarSegundaViaDasDto } from './dto/gerar-segunda-via-das.dto';
import { TransmitirDeclaracaoPgdasdDto } from './dto/transmitir-declaracao-pgdasd.dto';
import { ResultadoTransmissaoPgdasd, TransmitirDeclaracaoPgdasdUseCase } from '../aplicacao/casos-de-uso/transmitir-declaracao-pgdasd.usecase';
import { SincronizarDasDto } from './dto/sincronizar-das.dto';
import { SalvarConfiguracaoLancamentosDasDto } from './dto/salvar-configuracao-lancamentos-das.dto';
import { ResolverBaixaDasDto } from './dto/resolver-baixa-das.dto';
import { GerarDasCodigoBarrasMeiDto } from './dto/gerar-das-codigo-barras-mei.dto';
import { AtualizarBeneficioMeiDto } from './dto/atualizar-beneficio-mei.dto';
import { ConsultarUltimaDeclaracaoPgdasdUseCase } from '../aplicacao/casos-de-uso/consultar-ultima-declaracao-pgdasd.usecase';
import { GerarDasCodigoBarrasMeiUseCase } from '../aplicacao/casos-de-uso/gerar-das-codigo-barras-mei.usecase';
import { AtualizarBeneficioMeiUseCase } from '../aplicacao/casos-de-uso/atualizar-beneficio-mei.usecase';
import { ConsultarDividaAtivaMeiUseCase } from '../aplicacao/casos-de-uso/consultar-divida-ativa-mei.usecase';
import { EmitirComprovanteArrecadacaoUseCase } from '../aplicacao/casos-de-uso/emitir-comprovante-arrecadacao.usecase';
import { ContarDocumentosArrecadacaoUseCase } from '../aplicacao/casos-de-uso/contar-documentos-arrecadacao.usecase';
import { ListarHistoricoConsultasUseCase } from '../aplicacao/casos-de-uso/listar-historico-consultas.usecase';
import { RegistroHistoricoConsulta } from '../../serpro/aplicacao/portas/historico-consultas-servico.port';
import { TransmitirDeclaracaoDasnSimeiUseCase } from '../aplicacao/casos-de-uso/transmitir-declaracao-dasnsimei.usecase';
import { ConsultarUltimaDeclaracaoDasnSimeiUseCase } from '../aplicacao/casos-de-uso/consultar-ultima-declaracao-dasnsimei.usecase';
import { EmitirDasExcessoDasnSimeiUseCase } from '../aplicacao/casos-de-uso/emitir-das-excesso-dasnsimei.usecase';
import { TransmitirDeclaracaoDasnSimeiDto } from './dto/transmitir-declaracao-dasnsimei.dto';
import { ListarPedidosParcelamentoMeiUseCase } from '../aplicacao/casos-de-uso/listar-pedidos-parcelamento-mei.usecase';
import { ListarParcelasParaGerarMeiUseCase } from '../aplicacao/casos-de-uso/listar-parcelas-para-gerar-mei.usecase';
import { ConsultarParcelamentoMeiUseCase } from '../aplicacao/casos-de-uso/consultar-parcelamento-mei.usecase';
import { ConsultarDetalhePagamentoParcelaMeiUseCase } from '../aplicacao/casos-de-uso/consultar-detalhe-pagamento-parcela-mei.usecase';
import { GerarDasParcelamentoMeiUseCase } from '../aplicacao/casos-de-uso/gerar-das-parcelamento-mei.usecase';
import { GerarDasParcelamentoMeiDto } from './dto/gerar-das-parcelamento-mei.dto';
import { ProgramaParcelamentoMei, validarProgramaParcelamentoMei } from '../dominio/parcelamento-mei';
import { TransmitirDeclaracaoDefisDto } from './dto/transmitir-declaracao-defis.dto';
import { TransmitirDeclaracaoDefisUseCase } from '../aplicacao/casos-de-uso/transmitir-declaracao-defis.usecase';
import { ConsultarDeclaracoesDefisUseCase } from '../aplicacao/casos-de-uso/consultar-declaracoes-defis.usecase';
import { ConsultarUltimaDeclaracaoReciboDefisUseCase } from '../aplicacao/casos-de-uso/consultar-ultima-declaracao-recibo-defis.usecase';
import { ConsultarDeclaracaoReciboDefisUseCase } from '../aplicacao/casos-de-uso/consultar-declaracao-recibo-defis.usecase';
import { TransmitirDeclaracaoDctfwebDto } from './dto/transmitir-declaracao-dctfweb.dto';
import { GerarGuiaDctfwebUseCase } from '../aplicacao/casos-de-uso/gerar-guia-dctfweb.usecase';
import { ConsultarReciboDctfwebUseCase } from '../aplicacao/casos-de-uso/consultar-recibo-dctfweb.usecase';
import { ConsultarDeclaracaoCompletaDctfwebUseCase } from '../aplicacao/casos-de-uso/consultar-declaracao-completa-dctfweb.usecase';
import { ConsultarXmlDeclaracaoDctfwebUseCase } from '../aplicacao/casos-de-uso/consultar-xml-declaracao-dctfweb.usecase';
import { TransmitirDeclaracaoDctfwebUseCase } from '../aplicacao/casos-de-uso/transmitir-declaracao-dctfweb.usecase';
import { DadosPeriodoDctfweb } from '../dominio/dctfweb';

@Controller('empresas/:empresaId/das')
@UseGuards(SupabaseAuthGuard, PapeisGuard, ModulosGuard)
@ExigirModulo('fiscal')
export class DasController {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    private readonly listarDas: ListarDasUseCase,
    private readonly obterUrlPdf: ObterUrlPdfDasUseCase,
    private readonly obterUrlRecibo: ObterUrlReciboDasUseCase,
    private readonly obterUrlDeclaracao: ObterUrlDeclaracaoDasUseCase,
    private readonly sincronizarDasEmpresa: SincronizarDasEmpresaUseCase,
    private readonly estimarSincronizacao: EstimarSincronizacaoDasUseCase,
    private readonly gerarSegundaVia: GerarSegundaViaDasUseCase,
    private readonly buscarConfiguracaoLancamentos: BuscarConfiguracaoLancamentosDasUseCase,
    private readonly salvarConfiguracaoLancamentos: SalvarConfiguracaoLancamentosDasUseCase,
    private readonly listarPendentesBaixa: ListarDasPendentesBaixaUseCase,
    private readonly resolverBaixa: ResolverBaixaDasUseCase,
    private readonly gerarProvisaoManual: GerarProvisaoManualDasUseCase,
    private readonly transmitirDeclaracaoPgdasd: TransmitirDeclaracaoPgdasdUseCase,
    private readonly consultarUltimaDeclaracao: ConsultarUltimaDeclaracaoPgdasdUseCase,
    private readonly gerarDasCodigoBarrasMei: GerarDasCodigoBarrasMeiUseCase,
    private readonly atualizarBeneficioMei: AtualizarBeneficioMeiUseCase,
    private readonly consultarDividaAtivaMei: ConsultarDividaAtivaMeiUseCase,
    private readonly emitirComprovanteArrecadacao: EmitirComprovanteArrecadacaoUseCase,
    private readonly contarDocumentosArrecadacao: ContarDocumentosArrecadacaoUseCase,
    private readonly listarHistoricoConsultas: ListarHistoricoConsultasUseCase,
    private readonly transmitirDeclaracaoDasnSimei: TransmitirDeclaracaoDasnSimeiUseCase,
    private readonly consultarUltimaDeclaracaoDasnSimei: ConsultarUltimaDeclaracaoDasnSimeiUseCase,
    private readonly emitirDasExcessoDasnSimei: EmitirDasExcessoDasnSimeiUseCase,
    private readonly listarPedidosParcelamentoMei: ListarPedidosParcelamentoMeiUseCase,
    private readonly listarParcelasParaGerarMei: ListarParcelasParaGerarMeiUseCase,
    private readonly consultarParcelamentoMei: ConsultarParcelamentoMeiUseCase,
    private readonly consultarDetalhePagamentoParcelaMei: ConsultarDetalhePagamentoParcelaMeiUseCase,
    private readonly gerarDasParcelamentoMei: GerarDasParcelamentoMeiUseCase,
    private readonly transmitirDeclaracaoDefis: TransmitirDeclaracaoDefisUseCase,
    private readonly consultarDeclaracoesDefis: ConsultarDeclaracoesDefisUseCase,
    private readonly consultarUltimaDeclaracaoReciboDefis: ConsultarUltimaDeclaracaoReciboDefisUseCase,
    private readonly consultarDeclaracaoReciboDefis: ConsultarDeclaracaoReciboDefisUseCase,
    private readonly gerarGuiaDctfweb: GerarGuiaDctfwebUseCase,
    private readonly consultarReciboDctfweb: ConsultarReciboDctfwebUseCase,
    private readonly consultarDeclaracaoCompletaDctfweb: ConsultarDeclaracaoCompletaDctfwebUseCase,
    private readonly consultarXmlDeclaracaoDctfweb: ConsultarXmlDeclaracaoDctfwebUseCase,
    private readonly transmitirDeclaracaoDctfweb: TransmitirDeclaracaoDctfwebUseCase,
  ) {}

  @Get()
  async listar(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<DasListado[]> {
    await this.exigirPosse(empresaId, usuarioAtual);
    return this.listarDas.executar(empresaId);
  }

  @Get(':dasId/url')
  async url(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('dasId', ParseUUIDPipe) dasId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ url: string; expiraEmSegundos: number }> {
    await this.exigirPosse(empresaId, usuarioAtual);
    return this.obterUrlPdf.executar(empresaId, dasId);
  }

  /** Recibo de entrega da declaração (CONSDECREC15), cacheado no sync -- só Simples Nacional. */
  @Get(':dasId/recibo-url')
  async urlRecibo(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('dasId', ParseUUIDPipe) dasId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ url: string; expiraEmSegundos: number }> {
    await this.exigirPosse(empresaId, usuarioAtual);
    return this.obterUrlRecibo.executar(empresaId, dasId);
  }

  /** Declaração (Programa Gerador do DAS -- Declaratório), mesma chamada CONSDECREC15 do recibo -- só Simples Nacional. */
  @Get(':dasId/declaracao-url')
  async urlDeclaracao(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('dasId', ParseUUIDPipe) dasId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ url: string; expiraEmSegundos: number }> {
    await this.exigirPosse(empresaId, usuarioAtual);
    return this.obterUrlDeclaracao.executar(empresaId, dasId);
  }

  /**
   * Boleto real (código de barras), sob demanda -- sempre gera de novo no SERPRO (nunca
   * reusa um PDF salvo antes), diferente de `GET :dasId/url` (o Extrato, que é cacheado).
   */
  @Post(':dasId/segunda-via')
  async segundaVia(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('dasId', ParseUUIDPipe) dasId: string,
    @Body() dto: GerarSegundaViaDasDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<ResultadoSegundaViaDas> {
    await this.exigirPosse(empresaId, usuarioAtual);
    return this.gerarSegundaVia.executar(empresaId, dasId, dto.dataConsolidacao);
  }

  /**
   * Transmite a declaração PGDAS-D real pro SERPRO (TRANSDECLARACAO11) e encadeia a
   * geração do DAS -- ação irreversível (declaração fiscal real, só desfaz com
   * retificação formal). `competencia` no formato AAAA-MM-01.
   */
  @Post(':competencia/transmitir-declaracao')
  async transmitirDeclaracao(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('competencia') competencia: string,
    @Body() dto: TransmitirDeclaracaoPgdasdDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<ResultadoTransmissaoPgdasd> {
    await this.exigirPosse(empresaId, usuarioAtual);
    return this.transmitirDeclaracaoPgdasd.executar(empresaId, competencia, dto.chaveAtividadeServico, dto.dataConsolidacao);
  }

  /** Prévia de custo em créditos ANTES de sincronizar -- nunca chama o SERPRO/debita crédito, só leitura. */
  @Get('sincronizar/estimativa')
  async estimativaSincronizar(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Query('competenciaInicio') competenciaInicio: string | undefined,
    @Query('competenciaFim') competenciaFim: string | undefined,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<ResultadoEstimativa> {
    await this.exigirPosse(empresaId, usuarioAtual);
    return this.estimarSincronizacao.executar(empresaId, { competenciaInicio, competenciaFim });
  }

  /** Sync manual sob demanda -- complementa o cron diário, sem precisar esperar por ele. */
  @Post('sincronizar')
  async sincronizar(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Body() dto: SincronizarDasDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ competenciasNovas: number; pagamentosAtualizados: number }> {
    await this.exigirPosse(empresaId, usuarioAtual);
    return this.sincronizarDasEmpresa.executar(empresaId, dto);
  }

  @Get('configuracao-lancamentos')
  async obterConfiguracaoLancamentos(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<ConfiguracaoLancamentosDas | null> {
    await this.exigirPosse(empresaId, usuarioAtual);
    return this.buscarConfiguracaoLancamentos.executar(empresaId);
  }

  @Put('configuracao-lancamentos')
  async definirConfiguracaoLancamentos(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Body() dto: SalvarConfiguracaoLancamentosDasDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<void> {
    await this.exigirPosse(empresaId, usuarioAtual);
    return this.salvarConfiguracaoLancamentos.executar({
      empresaId,
      contaDebitoId: dto.contaDebitoId,
      contaCreditoId: dto.contaCreditoId,
      atualizadoPor: usuarioAtual.id,
    });
  }

  /** DAS já "pago" aguardando o contador escolher caixa/banco pra gerar a baixa contábil. */
  @Get('pendencias-baixa')
  async pendenciasBaixa(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<DasItem[]> {
    await this.exigirPosse(empresaId, usuarioAtual);
    return this.listarPendentesBaixa.executar(empresaId);
  }

  @Post(':dasId/baixa')
  async baixar(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('dasId', ParseUUIDPipe) dasId: string,
    @Body() dto: ResolverBaixaDasDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ lancamentoId: string }> {
    await this.exigirPosse(empresaId, usuarioAtual);
    const lancamentoId = await this.resolverBaixa.executar({
      empresaId,
      dasId,
      tipo: dto.tipo,
      bancoId: dto.bancoId,
      resolvidoPor: usuarioAtual.id,
    });
    return { lancamentoId };
  }

  /** "Gerar lançamento" manual pra um DAS que ficou sem provisão (geralmente porque a config não existia na hora do sync) -- nunca chama SERPRO, zero crédito. */
  @Post(':dasId/provisao')
  async gerarProvisao(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('dasId', ParseUUIDPipe) dasId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ contaPagarId: string }> {
    await this.exigirPosse(empresaId, usuarioAtual);
    return this.gerarProvisaoManual.executar(empresaId, dasId);
  }

  /** CONSULTIMADECREC14 (PGDASD) -- consulta avulsa, sem saber se existe/qual é o número da declaração. */
  @Get('pgdasd/ultima-declaracao')
  async ultimaDeclaracaoPgdasd(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Query('periodoApuracao') periodoApuracao: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<RegistroHistoricoConsulta> {
    await this.exigirPosse(empresaId, usuarioAtual);
    if (!periodoApuracao) throw new BadRequestException('periodoApuracao é obrigatório (AAAAMM)');
    return this.consultarUltimaDeclaracao.executar(empresaId, periodoApuracao);
  }

  /** TRANSDECLARACAO151 (DASNSIMEI) -- declaração anual do MEI, AÇÃO IRREVERSÍVEL (declaração fiscal real). */
  @Post('dasnsimei/transmitir-declaracao')
  async transmitirDeclaracaoDasnSimeiRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Body() dto: TransmitirDeclaracaoDasnSimeiDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<RegistroHistoricoConsulta> {
    await this.exigirPosse(empresaId, usuarioAtual);
    return this.transmitirDeclaracaoDasnSimei.executar(empresaId, dto.anoCalendario, {
      valorReceitaComercio: dto.valorReceitaComercio,
      valorReceitaServico: dto.valorReceitaServico,
      indicadorEmpregado: dto.indicadorEmpregado,
    });
  }

  /** CONSULTIMADECREC152 (DASNSIMEI) -- consulta a(s) declaração(ões) anual(is) do MEI já transmitida(s) num ano. */
  @Get('dasnsimei/ultima-declaracao')
  async ultimaDeclaracaoDasnSimei(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Query('anoCalendario') anoCalendario: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<RegistroHistoricoConsulta> {
    await this.exigirPosse(empresaId, usuarioAtual);
    if (!anoCalendario) throw new BadRequestException('anoCalendario é obrigatório (AAAA)');
    return this.consultarUltimaDeclaracaoDasnSimei.executar(empresaId, anoCalendario);
  }

  /** GERARDASEXCESSO153 (DASNSIMEI) -- DAS de excesso de receita bruta do MEI. */
  @Post('dasnsimei/das-excesso')
  async emitirDasExcessoDasnSimeiRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Body('anoCalendario') anoCalendario: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<RegistroHistoricoConsulta> {
    await this.exigirPosse(empresaId, usuarioAtual);
    if (!anoCalendario) throw new BadRequestException('anoCalendario é obrigatório (AAAA)');
    return this.emitirDasExcessoDasnSimei.executar(empresaId, anoCalendario);
  }

  /** TRANSDECLARACAO141 (DEFIS) -- declaração anual Simples Nacional (ME/EPP), AÇÃO IRREVERSÍVEL (declaração fiscal real). */
  @Post('defis/transmitir-declaracao')
  async transmitirDeclaracaoDefisRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Body() dto: TransmitirDeclaracaoDefisDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<RegistroHistoricoConsulta> {
    await this.exigirPosse(empresaId, usuarioAtual);
    return this.transmitirDeclaracaoDefis.executar(empresaId, dto.anoCalendario, {
      situacaoEspecial: dto.situacaoEspecial,
      inatividade: dto.inatividade,
      empresa: dto.empresa,
      naoOptante: dto.naoOptante,
    });
  }

  /** CONSDECLARACAO142 (DEFIS) -- lista todas as declarações já transmitidas pela empresa. */
  @Get('defis/declaracoes')
  async consultarDeclaracoesDefisRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<RegistroHistoricoConsulta> {
    await this.exigirPosse(empresaId, usuarioAtual);
    return this.consultarDeclaracoesDefis.executar(empresaId);
  }

  /** CONSULTIMADECREC143 (DEFIS) -- última declaração transmitida num ano-calendário, com recibo+PDF. */
  @Get('defis/ultima-declaracao')
  async consultarUltimaDeclaracaoReciboDefisRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Query('anoCalendario') anoCalendario: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<RegistroHistoricoConsulta> {
    await this.exigirPosse(empresaId, usuarioAtual);
    if (!anoCalendario) throw new BadRequestException('anoCalendario é obrigatório (AAAA)');
    return this.consultarUltimaDeclaracaoReciboDefis.executar(empresaId, anoCalendario);
  }

  /** CONSDECREC144 (DEFIS) -- declaração específica por idDefis, com recibo+PDF. */
  @Get('defis/declaracao')
  async consultarDeclaracaoReciboDefisRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Query('idDefis') idDefis: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<RegistroHistoricoConsulta> {
    await this.exigirPosse(empresaId, usuarioAtual);
    if (!idDefis) throw new BadRequestException('idDefis é obrigatório');
    return this.consultarDeclaracaoReciboDefis.executar(empresaId, idDefis);
  }

  /** Monta DadosPeriodoDctfweb a partir de query params -- categoria vem como string na URL, igual todo outro query param. */
  private montarPeriodoDctfweb(categoria: string, anoPA: string, mesPA?: string, diaPA?: string, cnoAfericao?: string, numeroReciboEntrega?: string, numProcReclamatoria?: string): DadosPeriodoDctfweb {
    if (!categoria) throw new BadRequestException('categoria é obrigatória');
    if (!anoPA) throw new BadRequestException('anoPA é obrigatório (AAAA)');
    return { categoria: Number(categoria), anoPA, mesPA, diaPA, cnoAfericao, numeroReciboEntrega, numProcReclamatoria };
  }

  /** GERARGUIA31 (DCTFWEB) -- DARF de declaração já ativa (já transmitida). */
  @Get('dctfweb/guia')
  async gerarGuiaDctfwebRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Query('categoria') categoria: string,
    @Query('anoPA') anoPA: string,
    @Query('mesPA') mesPA: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<RegistroHistoricoConsulta> {
    await this.exigirPosse(empresaId, usuarioAtual);
    return this.gerarGuiaDctfweb.executar(empresaId, this.montarPeriodoDctfweb(categoria, anoPA, mesPA));
  }

  /** CONSRECIBO32 (DCTFWEB) -- recibo de transmissão de declaração já entregue. */
  @Get('dctfweb/recibo')
  async consultarReciboDctfwebRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Query('categoria') categoria: string,
    @Query('anoPA') anoPA: string,
    @Query('mesPA') mesPA: string,
    @Query('diaPA') diaPA: string,
    @Query('cnoAfericao') cnoAfericao: string,
    @Query('numeroReciboEntrega') numeroReciboEntrega: string,
    @Query('numProcReclamatoria') numProcReclamatoria: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<RegistroHistoricoConsulta> {
    await this.exigirPosse(empresaId, usuarioAtual);
    return this.consultarReciboDctfweb.executar(empresaId, this.montarPeriodoDctfweb(categoria, anoPA, mesPA, diaPA, cnoAfericao, numeroReciboEntrega, numProcReclamatoria));
  }

  /** CONSDECCOMPLETA33 (DCTFWEB) -- relatório completo de declaração já transmitida. */
  @Get('dctfweb/declaracao-completa')
  async consultarDeclaracaoCompletaDctfwebRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Query('categoria') categoria: string,
    @Query('anoPA') anoPA: string,
    @Query('mesPA') mesPA: string,
    @Query('diaPA') diaPA: string,
    @Query('cnoAfericao') cnoAfericao: string,
    @Query('numeroReciboEntrega') numeroReciboEntrega: string,
    @Query('numProcReclamatoria') numProcReclamatoria: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<RegistroHistoricoConsulta> {
    await this.exigirPosse(empresaId, usuarioAtual);
    return this.consultarDeclaracaoCompletaDctfweb.executar(empresaId, this.montarPeriodoDctfweb(categoria, anoPA, mesPA, diaPA, cnoAfericao, numeroReciboEntrega, numProcReclamatoria));
  }

  /** CONSXMLDECLARACAO38 (DCTFWEB) -- XML de declaração já transmitida, ou gera o XML (ainda sem assinar) de uma declaração em andamento. */
  @Get('dctfweb/xml-declaracao')
  async consultarXmlDeclaracaoDctfwebRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Query('categoria') categoria: string,
    @Query('anoPA') anoPA: string,
    @Query('mesPA') mesPA: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<RegistroHistoricoConsulta> {
    await this.exigirPosse(empresaId, usuarioAtual);
    return this.consultarXmlDeclaracaoDctfweb.executar(empresaId, this.montarPeriodoDctfweb(categoria, anoPA, mesPA));
  }

  /** TRANSDECLARACAO310 (DCTFWEB) -- assina e transmite a declaração em andamento. AÇÃO IRREVERSÍVEL. */
  @Post('dctfweb/transmitir-declaracao')
  async transmitirDeclaracaoDctfwebRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Body() dto: TransmitirDeclaracaoDctfwebDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<RegistroHistoricoConsulta> {
    await this.exigirPosse(empresaId, usuarioAtual);
    return this.transmitirDeclaracaoDctfweb.executar(empresaId, {
      categoria: dto.categoria,
      anoPA: dto.anoPA,
      mesPA: dto.mesPA,
      diaPA: dto.diaPA,
      cnoAfericao: dto.cnoAfericao,
      numeroReciboEntrega: dto.numeroReciboEntrega,
      numProcReclamatoria: dto.numProcReclamatoria,
    });
  }

  /** PEDIDOSPARC2x3 -- lista pedidos de parcelamento MEI (PARCMEI/PARCMEI-ESP/PERTMEI/RELPMEI, query "programa"). */
  @Get('parcelamento-mei/pedidos')
  async pedidosParcelamentoMei(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Query('programa') programa: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<RegistroHistoricoConsulta> {
    await this.exigirPosse(empresaId, usuarioAtual);
    return this.listarPedidosParcelamentoMei.executar(empresaId, this.validarPrograma(programa));
  }

  /** PARCELASPARAGERAR2x2 -- lista parcelas disponíveis pra gerar DAS. */
  @Get('parcelamento-mei/parcelas-para-gerar')
  async parcelasParaGerarParcelamentoMei(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Query('programa') programa: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<RegistroHistoricoConsulta> {
    await this.exigirPosse(empresaId, usuarioAtual);
    return this.listarParcelasParaGerarMei.executar(empresaId, this.validarPrograma(programa));
  }

  /** OBTERPARC2x4 -- detalhes completos de um parcelamento (consolidação, alterações de dívida, pagamentos). */
  @Get('parcelamento-mei/consultar')
  async consultarParcelamentoMeiRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Query('programa') programa: string,
    @Query('numeroParcelamento') numeroParcelamento: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<RegistroHistoricoConsulta> {
    await this.exigirPosse(empresaId, usuarioAtual);
    if (!numeroParcelamento) throw new BadRequestException('numeroParcelamento é obrigatório');
    return this.consultarParcelamentoMei.executar(empresaId, this.validarPrograma(programa), Number(numeroParcelamento));
  }

  /** DETPAGTOPARC2x5 -- detalhe de pagamento de uma parcela específica. */
  @Get('parcelamento-mei/detalhe-pagamento')
  async detalhePagamentoParcelamentoMei(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Query('programa') programa: string,
    @Query('numeroParcelamento') numeroParcelamento: string,
    @Query('anoMesParcela') anoMesParcela: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<RegistroHistoricoConsulta> {
    await this.exigirPosse(empresaId, usuarioAtual);
    if (!numeroParcelamento) throw new BadRequestException('numeroParcelamento é obrigatório');
    if (!anoMesParcela) throw new BadRequestException('anoMesParcela é obrigatório (AAAAMM)');
    return this.consultarDetalhePagamentoParcelaMei.executar(empresaId, this.validarPrograma(programa), Number(numeroParcelamento), anoMesParcela);
  }

  /** GERARDAS2x1 (funcionalidade Emitir) -- DAS de uma parcela do parcelamento MEI. */
  @Post('parcelamento-mei/gerar-das')
  async gerarDasParcelamentoMeiRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Body() dto: GerarDasParcelamentoMeiDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<RegistroHistoricoConsulta> {
    await this.exigirPosse(empresaId, usuarioAtual);
    return this.gerarDasParcelamentoMei.executar(empresaId, dto.programa, dto.parcelaParaEmitir);
  }

  /** GERARDASCODBARRA22 (PGMEI) -- DAS só com código de barras, sem PDF. */
  @Post('mei/codigo-barras')
  async codigoBarrasMei(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Body() dto: GerarDasCodigoBarrasMeiDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<RegistroHistoricoConsulta> {
    await this.exigirPosse(empresaId, usuarioAtual);
    return this.gerarDasCodigoBarrasMei.executar(empresaId, dto.periodoApuracao, dto.dataConsolidacao);
  }

  /** ATUBENEFICIO23 (PGMEI) -- atualiza indicador de benefício por período. */
  @Post('mei/beneficio')
  async beneficioMei(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Body() dto: AtualizarBeneficioMeiDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<RegistroHistoricoConsulta> {
    await this.exigirPosse(empresaId, usuarioAtual);
    return this.atualizarBeneficioMei.executar(empresaId, dto.anoCalendario, dto.infoBeneficio);
  }

  /** DIVIDAATIVA24 (PGMEI) -- consulta dívida ativa por ano-calendário. */
  @Get('mei/divida-ativa')
  async dividaAtivaMei(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Query('anoCalendario') anoCalendario: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<RegistroHistoricoConsulta> {
    await this.exigirPosse(empresaId, usuarioAtual);
    if (!anoCalendario) throw new BadRequestException('anoCalendario é obrigatório (AAAA)');
    return this.consultarDividaAtivaMei.executar(empresaId, anoCalendario);
  }

  /** COMPARRECADACAO72 (PAGTOWEB) -- emite o comprovante de arrecadação em PDF, sempre de novo (nunca cacheado), salva no histórico (signed URL, nunca base64 pro frontend). */
  @Get('pagtoweb/comprovante')
  async comprovanteArrecadacao(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Query('numeroDocumento') numeroDocumento: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<RegistroHistoricoConsulta> {
    await this.exigirPosse(empresaId, usuarioAtual);
    if (!numeroDocumento) throw new BadRequestException('numeroDocumento é obrigatório');
    return this.emitirComprovanteArrecadacao.executar(empresaId, numeroDocumento);
  }

  /** CONTACONSDOCARRPG73 (PAGTOWEB) -- conta documentos de arrecadação pagos, com filtros opcionais. */
  @Get('pagtoweb/contar-documentos')
  async contarDocumentos(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Query('dataInicio') dataInicio: string | undefined,
    @Query('dataFim') dataFim: string | undefined,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<RegistroHistoricoConsulta> {
    await this.exigirPosse(empresaId, usuarioAtual);
    return this.contarDocumentosArrecadacao.executar(empresaId, { dataInicio, dataFim });
  }

  /** Histórico já salvo de um dos 6 serviços de gap acima -- nunca chama o SERPRO, zero custo de crédito. */
  @Get('historico/:idServico')
  async listarHistorico(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('idServico') idServico: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<RegistroHistoricoConsulta[]> {
    await this.exigirPosse(empresaId, usuarioAtual);
    return this.listarHistoricoConsultas.executar(empresaId, idServico);
  }

  /** `validarProgramaParcelamentoMei` lança Error puro (camada de domínio) -- converte pra 400 aqui na apresentação. */
  private validarPrograma(programa: string): ProgramaParcelamentoMei {
    try {
      return validarProgramaParcelamentoMei(programa);
    } catch (erro) {
      throw new BadRequestException((erro as Error).message);
    }
  }

  private async exigirPosse(empresaId: string, usuarioAtual: UsuarioAutenticado): Promise<void> {
    if (usuarioAtual.papel === Papel.SUPER_ADMIN) return;

    const empresa = await this.empresasRepositorio.buscarPorId(empresaId);
    if (!empresa) {
      throw new NotFoundException('Empresa não encontrada');
    }
    this.checarPosse(usuarioAtual, empresa);
  }

  /** Mesmo padrão de posse de CaixaPostalController/SerproController. */
  private checarPosse(usuarioAtual: UsuarioAutenticado, empresa: Empresa): void {
    const ehContadorDono = usuarioAtual.contadorId !== null && usuarioAtual.contadorId === empresa.contadorId;
    const ehDaPropriaEmpresa = usuarioAtual.empresaId !== null && usuarioAtual.empresaId === empresa.id;
    const ehPlataformaNaPropria = usuarioAtual.escopo === 'plataforma' && empresa.tipo === 'interna_plataforma';
    if (!ehContadorDono && !ehDaPropriaEmpresa && !ehPlataformaNaPropria) {
      throw new ForbiddenException('Sem autoridade sobre esta empresa');
    }
  }
}
