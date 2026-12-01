import { BadRequestException, Body, Controller, ForbiddenException, Get, Inject, NotFoundException, Param, ParseUUIDPipe, Post, Put, Query, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { ExigirPermissao } from '../../auth/apresentacao/decorators/exigir-permissao.decorator';
import { UsuarioAtual } from '../../auth/apresentacao/decorators/usuario-atual.decorator';
import { PapeisGuard } from '../../auth/apresentacao/guards/papeis.guard';
import { PermissoesGuard } from '../../auth/apresentacao/guards/permissoes.guard';
import { SupabaseAuthGuard } from '../../auth/apresentacao/guards/supabase-auth.guard';
import { UsuarioAutenticado } from '../../auth/apresentacao/tipos/requisicao-autenticada';
import { Papel } from '../../auth/dominio/papel';
import { Empresa, EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../empresas/aplicacao/portas/empresas-repositorio.port';
import { AprovarNotaFiscalUseCase } from '../aplicacao/casos-de-uso/aprovar-nota-fiscal.usecase';
import { BuscarConfiguracaoLancamentosNfUseCase } from '../aplicacao/casos-de-uso/buscar-configuracao-lancamentos-nf.usecase';
import { BuscarConfiguracaoEfdContribuicoesUseCase } from '../aplicacao/casos-de-uso/buscar-configuracao-efd-contribuicoes.usecase';
import { BuscarConfiguracaoEfdIcmsIpiUseCase } from '../aplicacao/casos-de-uso/buscar-configuracao-efd-icms-ipi.usecase';
import { GerarEfdContribuicoesUseCase } from '../aplicacao/casos-de-uso/gerar-efd-contribuicoes.usecase';
import { GerarEfdIcmsIpiUseCase } from '../aplicacao/casos-de-uso/gerar-efd-icms-ipi.usecase';
import { GerarTokenAgenteUseCase } from '../aplicacao/casos-de-uso/gerar-token-agente.usecase';
import { ListarCfopsUseCase } from '../aplicacao/casos-de-uso/listar-cfops.usecase';
import { ListarConfiguracoesLancamentoCfopUseCase } from '../aplicacao/casos-de-uso/listar-configuracoes-lancamento-cfop.usecase';
import { ListarNotasFiscaisPendentesUseCase } from '../aplicacao/casos-de-uso/listar-notas-fiscais-pendentes.usecase';
import { ListarItensApuracaoTributariaUseCase, ItemApuracaoTributaria } from '../aplicacao/casos-de-uso/listar-itens-apuracao-tributaria.usecase';
import { ListarNotasFiscaisPorPeriodoUseCase } from '../aplicacao/casos-de-uso/listar-notas-fiscais-por-periodo.usecase';
import { ObterApuracaoFiscalPeriodoUseCase, ItemAgregadoApuracaoFiscal } from '../aplicacao/casos-de-uso/obter-apuracao-fiscal-periodo.usecase';
import { ObterDetalheNotaFiscalUseCase } from '../aplicacao/casos-de-uso/obter-detalhe-nota-fiscal.usecase';
import { ObterStatusAgenteUseCase } from '../aplicacao/casos-de-uso/obter-status-agente.usecase';
import { ObterUrlDownloadAgenteUseCase } from '../aplicacao/casos-de-uso/obter-url-download-agente.usecase';
import { ObterUrlXmlNotaFiscalUseCase } from '../aplicacao/casos-de-uso/obter-url-xml-nota-fiscal.usecase';
import { RejeitarNotaFiscalUseCase } from '../aplicacao/casos-de-uso/rejeitar-nota-fiscal.usecase';
import { RevogarTokenAgenteUseCase } from '../aplicacao/casos-de-uso/revogar-token-agente.usecase';
import { SalvarConfiguracaoEfdContribuicoesUseCase } from '../aplicacao/casos-de-uso/salvar-configuracao-efd-contribuicoes.usecase';
import { SalvarConfiguracaoEfdIcmsIpiUseCase } from '../aplicacao/casos-de-uso/salvar-configuracao-efd-icms-ipi.usecase';
import { SalvarConfiguracaoLancamentoCfopUseCase } from '../aplicacao/casos-de-uso/salvar-configuracao-lancamento-cfop.usecase';
import { SalvarConfiguracaoLancamentosNfUseCase } from '../aplicacao/casos-de-uso/salvar-configuracao-lancamentos-nf.usecase';
import { AgenteNotasFiscais } from '../aplicacao/portas/agentes-notas-fiscais-repositorio.port';
import { Cfop, ConfiguracaoLancamentoCfop } from '../dominio/cfop';
import { ConfiguracaoEfdContribuicoes } from '../aplicacao/portas/efd-contribuicoes-repositorio.port';
import { ConfiguracaoEfdIcmsIpi } from '../aplicacao/portas/efd-icms-ipi-repositorio.port';
import { ConfiguracaoLancamentosNf, NotaFiscalDetalhe, NotaFiscalResumo } from '../aplicacao/portas/notas-fiscais-repositorio.port';
import { ExigirModulo } from '../../common/modulos/exigir-modulo.decorator';
import { ModulosGuard } from '../../common/modulos/modulos.guard';
import { RejeitarNotaFiscalDto } from './dto/rejeitar-nota-fiscal.dto';
import { SalvarConfiguracaoEfdContribuicoesDto } from './dto/salvar-configuracao-efd-contribuicoes.dto';
import { SalvarConfiguracaoEfdIcmsIpiDto } from './dto/salvar-configuracao-efd-icms-ipi.dto';
import { SalvarConfiguracaoLancamentoCfopDto } from './dto/salvar-configuracao-lancamento-cfop.dto';
import { SalvarConfiguracaoLancamentosNfDto } from './dto/salvar-configuracao-lancamentos-nf.dto';

@Controller('empresas/:empresaId/notas-fiscais')
@UseGuards(SupabaseAuthGuard, PapeisGuard, PermissoesGuard, ModulosGuard)
export class NotasFiscaisController {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    private readonly listarPendentes: ListarNotasFiscaisPendentesUseCase,
    private readonly listarPorPeriodo: ListarNotasFiscaisPorPeriodoUseCase,
    private readonly obterDetalhe: ObterDetalheNotaFiscalUseCase,
    private readonly obterUrlXml: ObterUrlXmlNotaFiscalUseCase,
    private readonly aprovarNotaFiscal: AprovarNotaFiscalUseCase,
    private readonly rejeitarNotaFiscal: RejeitarNotaFiscalUseCase,
    private readonly buscarConfiguracaoLancamentos: BuscarConfiguracaoLancamentosNfUseCase,
    private readonly salvarConfiguracaoLancamentos: SalvarConfiguracaoLancamentosNfUseCase,
    private readonly gerarTokenAgente: GerarTokenAgenteUseCase,
    private readonly revogarTokenAgente: RevogarTokenAgenteUseCase,
    private readonly obterStatusAgente: ObterStatusAgenteUseCase,
    private readonly obterUrlDownloadAgente: ObterUrlDownloadAgenteUseCase,
    private readonly listarItensApuracaoTributaria: ListarItensApuracaoTributariaUseCase,
    private readonly obterApuracaoFiscalPeriodo: ObterApuracaoFiscalPeriodoUseCase,
    private readonly listarCfops: ListarCfopsUseCase,
    private readonly listarConfiguracoesLancamentoCfop: ListarConfiguracoesLancamentoCfopUseCase,
    private readonly salvarConfiguracaoLancamentoCfop: SalvarConfiguracaoLancamentoCfopUseCase,
    private readonly buscarConfiguracaoEfd: BuscarConfiguracaoEfdContribuicoesUseCase,
    private readonly salvarConfiguracaoEfd: SalvarConfiguracaoEfdContribuicoesUseCase,
    private readonly gerarEfdContribuicoes: GerarEfdContribuicoesUseCase,
    private readonly buscarConfiguracaoEfdIcmsIpi: BuscarConfiguracaoEfdIcmsIpiUseCase,
    private readonly salvarConfiguracaoEfdIcmsIpi: SalvarConfiguracaoEfdIcmsIpiUseCase,
    private readonly gerarEfdIcmsIpi: GerarEfdIcmsIpiUseCase,
  ) {}

  @Get('apuracao-tributaria')
  @ExigirPermissao('notas_fiscais:visualizar')
  async obterApuracaoTributariaRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Query('dataInicio') dataInicio: string,
    @Query('dataFim') dataFim: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<ItemApuracaoTributaria[]> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.listarItensApuracaoTributaria.executar(empresaId, dataInicio, dataFim);
  }

  @Get('agente/download')
  @ExigirPermissao('notas_fiscais:visualizar')
  async obterUrlDownloadAgenteRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ url: string; expiraEmSegundos: number }> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.obterUrlDownloadAgente.executar();
  }

  @Get('painel')
  @ExigirPermissao('notas_fiscais:visualizar')
  async obterPainelRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Query('dataInicio') dataInicio: string,
    @Query('dataFim') dataFim: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<NotaFiscalResumo[]> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.listarPorPeriodo.executar(empresaId, dataInicio, dataFim);
  }

  @Get('agente/status')
  @ExigirPermissao('notas_fiscais:visualizar')
  async obterStatusAgenteRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<AgenteNotasFiscais | null> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.obterStatusAgente.executar(empresaId);
  }

  @Get('pendentes')
  @ExigirPermissao('notas_fiscais:visualizar')
  async listarPendentesRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<NotaFiscalResumo[]> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.listarPendentes.executar(empresaId);
  }

  @Get('configuracao-lancamentos')
  @ExigirPermissao('notas_fiscais:visualizar')
  async obterConfiguracaoLancamentosRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<ConfiguracaoLancamentosNf | null> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.buscarConfiguracaoLancamentos.executar(empresaId);
  }

  @Put('configuracao-lancamentos')
  @ExigirPermissao('notas_fiscais:editar')
  async salvarConfiguracaoLancamentosRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Body() dto: SalvarConfiguracaoLancamentosNfDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ ok: true }> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    await this.salvarConfiguracaoLancamentos.executar({
      empresaId,
      contaPatrimonialEntradaId: dto.contaPatrimonialEntradaId,
      contaResultadoEntradaId: dto.contaResultadoEntradaId,
      contaPatrimonialSaidaId: dto.contaPatrimonialSaidaId,
      contaResultadoSaidaId: dto.contaResultadoSaidaId,
      contaRecebimentoVistaId: dto.contaRecebimentoVistaId ?? null,
      contaImpostosRecuperarId: dto.contaImpostosRecuperarId ?? null,
      atualizadoPor: usuarioAtual.id,
    });
    return { ok: true };
  }

  @Get('apuracao-fiscal')
  @ExigirPermissao('notas_fiscais:visualizar')
  async obterApuracaoFiscalRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Query('dataInicio') dataInicio: string,
    @Query('dataFim') dataFim: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<ItemAgregadoApuracaoFiscal[]> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.obterApuracaoFiscalPeriodo.executar(empresaId, dataInicio, dataFim);
  }

  @Get('cfops')
  @ExigirPermissao('notas_fiscais:visualizar')
  async listarCfopsRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<Cfop[]> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.listarCfops.executar();
  }

  @Get('configuracao-lancamento-cfop')
  @ExigirPermissao('notas_fiscais:visualizar')
  async listarConfiguracoesLancamentoCfopRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<ConfiguracaoLancamentoCfop[]> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.listarConfiguracoesLancamentoCfop.executar(empresaId);
  }

  @Put('configuracao-lancamento-cfop')
  @ExigirPermissao('notas_fiscais:editar')
  async salvarConfiguracaoLancamentoCfopRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Body() dto: SalvarConfiguracaoLancamentoCfopDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ ok: true }> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    await this.salvarConfiguracaoLancamentoCfop.executar({
      empresaId,
      cfop: dto.cfop,
      contaDebitoId: dto.contaDebitoId,
      atualizadoPor: usuarioAtual.id,
    });
    return { ok: true };
  }

  @Get('configuracao-efd-contribuicoes')
  @ExigirModulo('sped')
  @ExigirPermissao('notas_fiscais:visualizar')
  async obterConfiguracaoEfdContribuicoesRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<ConfiguracaoEfdContribuicoes | null> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.buscarConfiguracaoEfd.executar(empresaId);
  }

  @Put('configuracao-efd-contribuicoes')
  @ExigirModulo('sped')
  @ExigirPermissao('notas_fiscais:editar')
  async salvarConfiguracaoEfdContribuicoesRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Body() dto: SalvarConfiguracaoEfdContribuicoesDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ ok: true }> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    await this.salvarConfiguracaoEfd.executar({
      empresaId,
      uf: dto.uf ?? null,
      inscricaoEstadual: dto.inscricaoEstadual ?? null,
      indicadorAtividade: dto.indicadorAtividade,
      regimeApuracao: dto.regimeApuracao,
      contabilistaNome: dto.contabilistaNome ?? null,
      contabilistaCpf: dto.contabilistaCpf ?? null,
      contabilistaCrc: dto.contabilistaCrc ?? null,
      codVersaoLeiaute: dto.codVersaoLeiaute,
      atualizadoPor: usuarioAtual.id,
    });
    return { ok: true };
  }

  @Get('efd-contribuicoes')
  @ExigirModulo('sped')
  @ExigirPermissao('notas_fiscais:visualizar')
  async gerarEfdContribuicoesRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Query('competencia') competencia: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
    @Res() res: Response,
  ): Promise<void> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    if (!/^\d{4}-\d{2}$/.test(competencia ?? '')) {
      throw new BadRequestException('competencia deve estar no formato AAAA-MM');
    }
    const { conteudo, avisos } = await this.gerarEfdContribuicoes.executar(empresaId, competencia);
    res
      .status(200)
      .set({
        'Content-Type': 'text/plain; charset=ISO-8859-1',
        'Content-Disposition': `attachment; filename="efd-contribuicoes-${competencia}.txt"`,
        'X-Avisos-Geracao': encodeURIComponent(JSON.stringify(avisos)),
        'Access-Control-Expose-Headers': 'X-Avisos-Geracao',
      })
      .send(Buffer.from(conteudo, 'latin1'));
  }

  @Get('configuracao-efd-icms-ipi')
  @ExigirModulo('sped')
  @ExigirPermissao('notas_fiscais:visualizar')
  async obterConfiguracaoEfdIcmsIpiRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<ConfiguracaoEfdIcmsIpi | null> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.buscarConfiguracaoEfdIcmsIpi.executar(empresaId);
  }

  @Put('configuracao-efd-icms-ipi')
  @ExigirModulo('sped')
  @ExigirPermissao('notas_fiscais:editar')
  async salvarConfiguracaoEfdIcmsIpiRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Body() dto: SalvarConfiguracaoEfdIcmsIpiDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ ok: true }> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    await this.salvarConfiguracaoEfdIcmsIpi.executar({
      empresaId,
      uf: dto.uf ?? null,
      inscricaoEstadual: dto.inscricaoEstadual ?? null,
      indicadorAtividade: dto.indicadorAtividade,
      indicadorPerfil: dto.indicadorPerfil,
      codVersaoLeiaute: dto.codVersaoLeiaute,
      atualizadoPor: usuarioAtual.id,
    });
    return { ok: true };
  }

  @Get('efd-icms-ipi')
  @ExigirModulo('sped')
  @ExigirPermissao('notas_fiscais:visualizar')
  async gerarEfdIcmsIpiRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Query('competencia') competencia: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
    @Res() res: Response,
  ): Promise<void> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    if (!/^\d{4}-\d{2}$/.test(competencia ?? '')) {
      throw new BadRequestException('competencia deve estar no formato AAAA-MM');
    }
    const { conteudo, avisos } = await this.gerarEfdIcmsIpi.executar(empresaId, competencia);
    res
      .status(200)
      .set({
        'Content-Type': 'text/plain; charset=ISO-8859-1',
        'Content-Disposition': `attachment; filename="efd-icms-ipi-${competencia}.txt"`,
        'X-Avisos-Geracao': encodeURIComponent(JSON.stringify(avisos)),
        'Access-Control-Expose-Headers': 'X-Avisos-Geracao',
      })
      .send(Buffer.from(conteudo, 'latin1'));
  }

  @Post('agente/token')
  @ExigirPermissao('notas_fiscais:editar')
  async gerarTokenAgenteRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ token: string }> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.gerarTokenAgente.executar(empresaId, usuarioAtual.id);
  }

  @Post('agente/token/revogar')
  @ExigirPermissao('notas_fiscais:editar')
  async revogarTokenAgenteRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ ok: true }> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    await this.revogarTokenAgente.executar(empresaId, usuarioAtual.id);
    return { ok: true };
  }

  @Get(':id')
  @ExigirPermissao('notas_fiscais:visualizar')
  async obterDetalheRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<NotaFiscalDetalhe> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.obterDetalhe.executar(id, empresaId);
  }

  @Get(':id/xml-url')
  @ExigirPermissao('notas_fiscais:visualizar')
  async obterUrlXmlRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ url: string; expiraEmSegundos: number }> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.obterUrlXml.executar(id, empresaId);
  }

  @Post(':id/aprovar')
  @ExigirPermissao('notas_fiscais:editar')
  async aprovarRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ contaPagarId: string | null; contaReceberId: string | null }> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.aprovarNotaFiscal.executar(id, empresaId, usuarioAtual.id);
  }

  @Post(':id/rejeitar')
  @ExigirPermissao('notas_fiscais:editar')
  async rejeitarRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejeitarNotaFiscalDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ ok: true }> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    await this.rejeitarNotaFiscal.executar(id, empresaId, dto.motivoRejeicao, usuarioAtual.id);
    return { ok: true };
  }

  private async buscarEmpresaOuFalhar(empresaId: string): Promise<Empresa> {
    const empresa = await this.empresasRepositorio.buscarPorId(empresaId);
    if (!empresa) throw new NotFoundException('Empresa não encontrada');
    return empresa;
  }

  private exigirPosse(usuarioAtual: UsuarioAutenticado, empresa: Empresa): void {
    if (usuarioAtual.papel === Papel.SUPER_ADMIN) return;
    const ehContadorDono = usuarioAtual.contadorId !== null && usuarioAtual.contadorId === empresa.contadorId;
    const ehDaPropriaEmpresa = usuarioAtual.empresaId !== null && usuarioAtual.empresaId === empresa.id;
    if (!ehContadorDono && !ehDaPropriaEmpresa) {
      throw new ForbiddenException('Sem autoridade sobre esta empresa');
    }
  }
}
