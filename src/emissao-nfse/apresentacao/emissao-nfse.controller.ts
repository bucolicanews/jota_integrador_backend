import { Body, Controller, ForbiddenException, Get, Header, Inject, NotFoundException, Param, ParseUUIDPipe, Patch, Post, Query, StreamableFile, UseGuards } from '@nestjs/common';
import { ExigirPermissao } from '../../auth/apresentacao/decorators/exigir-permissao.decorator';
import { UsuarioAtual } from '../../auth/apresentacao/decorators/usuario-atual.decorator';
import { PapeisGuard } from '../../auth/apresentacao/guards/papeis.guard';
import { PermissoesGuard } from '../../auth/apresentacao/guards/permissoes.guard';
import { SupabaseAuthGuard } from '../../auth/apresentacao/guards/supabase-auth.guard';
import { UsuarioAutenticado } from '../../auth/apresentacao/tipos/requisicao-autenticada';
import { Papel } from '../../auth/dominio/papel';
import { Empresa, EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../empresas/aplicacao/portas/empresas-repositorio.port';
import { CancelarNfseUseCase } from '../aplicacao/casos-de-uso/cancelar-nfse.usecase';
import { CriarRascunhoNfseUseCase } from '../aplicacao/casos-de-uso/criar-rascunho-nfse.usecase';
import { EditarRascunhoNfseUseCase } from '../aplicacao/casos-de-uso/editar-rascunho-nfse.usecase';
import { GerarDanfseNfseEmitidaUseCase } from '../aplicacao/casos-de-uso/gerar-danfse-nfse-emitida.usecase';
import { ListarNfseEmitidasUseCase } from '../aplicacao/casos-de-uso/listar-nfse-emitidas.usecase';
import { ObterDetalheNfseEmitidaUseCase } from '../aplicacao/casos-de-uso/obter-detalhe-nfse-emitida.usecase';
import { SubstituirNfseUseCase } from '../aplicacao/casos-de-uso/substituir-nfse.usecase';
import { TransmitirNfseUseCase } from '../aplicacao/casos-de-uso/transmitir-nfse.usecase';
import { NotaFiscalEmitida } from '../dominio/nota-fiscal-emitida';
import { CancelarNfseDto } from './dto/cancelar-nfse.dto';
import { EditarRascunhoNfseDto } from './dto/editar-rascunho-nfse.dto';
import { EmitirNfseDto } from './dto/emitir-nfse.dto';
import { SubstituirNfseDto } from './dto/substituir-nfse.dto';

@Controller('empresas/:empresaId/nfse-emitidas')
@UseGuards(SupabaseAuthGuard, PapeisGuard, PermissoesGuard)
export class EmissaoNfseController {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    private readonly criarRascunhoNfse: CriarRascunhoNfseUseCase,
    private readonly editarRascunhoNfse: EditarRascunhoNfseUseCase,
    private readonly transmitirNfse: TransmitirNfseUseCase,
    private readonly cancelarNfse: CancelarNfseUseCase,
    private readonly substituirNfse: SubstituirNfseUseCase,
    private readonly listarNfseEmitidas: ListarNfseEmitidasUseCase,
    private readonly obterDetalhe: ObterDetalheNfseEmitidaUseCase,
    private readonly gerarDanfse: GerarDanfseNfseEmitidaUseCase,
  ) {}

  @Get()
  @ExigirPermissao('nfse_emissao:visualizar')
  async listarRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<NotaFiscalEmitida[]> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.listarNfseEmitidas.executar(empresaId);
  }

  @Get(':id')
  @ExigirPermissao('nfse_emissao:visualizar')
  async obterDetalheRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<NotaFiscalEmitida> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.obterDetalhe.executar(id, empresaId);
  }

  @Get(':id/danfse')
  @ExigirPermissao('nfse_emissao:visualizar')
  @Header('Content-Type', 'application/pdf')
  async gerarDanfseRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Query('canhoto') canhoto: string | undefined,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<StreamableFile> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    const pdf = await this.gerarDanfse.executar(id, empresaId, {
      canhoto: canhoto !== undefined ? canhoto === 'true' : undefined,
    });
    return new StreamableFile(pdf);
  }

  @Post()
  @ExigirPermissao('nfse_emissao:criar')
  async emitirRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Body() dto: EmitirNfseDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<NotaFiscalEmitida> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.criarRascunhoNfse.executar({
      empresaId,
      serie: dto.serie,
      codigoTributacaoNacional: dto.codigoTributacaoNacional,
      dataCompetencia: dto.dataCompetencia,
      valorServico: dto.valorServico,
      tomadorCnpj: dto.tomadorCnpj ?? null,
      tomadorCpf: dto.tomadorCpf ?? null,
      tomadorNome: dto.tomadorNome ?? null,
      tomadorClienteId: dto.tomadorClienteId ?? null,
    });
  }

  @Patch(':id')
  @ExigirPermissao('nfse_emissao:editar')
  async editarRascunhoRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EditarRascunhoNfseDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<NotaFiscalEmitida> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.editarRascunhoNfse.executar(id, empresaId, {
      codigoTributacaoNacional: dto.codigoTributacaoNacional,
      dataCompetencia: dto.dataCompetencia,
      valorServico: dto.valorServico,
      tomadorCnpj: dto.tomadorCnpj ?? null,
      tomadorCpf: dto.tomadorCpf ?? null,
      tomadorNome: dto.tomadorNome ?? null,
      tomadorClienteId: dto.tomadorClienteId ?? null,
    });
  }

  @Post(':id/transmitir')
  @ExigirPermissao('nfse_emissao:criar')
  async transmitirRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<NotaFiscalEmitida> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.transmitirNfse.executar(id, empresaId);
  }

  @Post(':id/cancelar')
  @ExigirPermissao('nfse_emissao:editar')
  async cancelarRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelarNfseDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ ok: true }> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    await this.cancelarNfse.executar(id, empresaId, dto.codigoMotivo, dto.motivo, usuarioAtual.id);
    return { ok: true };
  }

  @Post(':id/substituir')
  @ExigirPermissao('nfse_emissao:editar')
  async substituirRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SubstituirNfseDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<NotaFiscalEmitida> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.substituirNfse.executar(id, dto.codigoMotivo, dto.descricaoMotivo, {
      empresaId,
      serie: dto.serie,
      codigoTributacaoNacional: dto.codigoTributacaoNacional,
      dataCompetencia: dto.dataCompetencia,
      valorServico: dto.valorServico,
      tomadorCnpj: dto.tomadorCnpj ?? null,
      tomadorCpf: dto.tomadorCpf ?? null,
      tomadorNome: dto.tomadorNome ?? null,
      tomadorClienteId: dto.tomadorClienteId ?? null,
    });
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
