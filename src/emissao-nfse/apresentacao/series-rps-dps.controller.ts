import { Body, Controller, ForbiddenException, Get, Inject, NotFoundException, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { ExigirPermissao } from '../../auth/apresentacao/decorators/exigir-permissao.decorator';
import { UsuarioAtual } from '../../auth/apresentacao/decorators/usuario-atual.decorator';
import { PapeisGuard } from '../../auth/apresentacao/guards/papeis.guard';
import { PermissoesGuard } from '../../auth/apresentacao/guards/permissoes.guard';
import { SupabaseAuthGuard } from '../../auth/apresentacao/guards/supabase-auth.guard';
import { UsuarioAutenticado } from '../../auth/apresentacao/tipos/requisicao-autenticada';
import { Papel } from '../../auth/dominio/papel';
import { Empresa, EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../empresas/aplicacao/portas/empresas-repositorio.port';
import { CriarSerieUseCase } from '../aplicacao/casos-de-uso/criar-serie.usecase';
import { ListarSeriesUseCase } from '../aplicacao/casos-de-uso/listar-series.usecase';
import { SerieNumeracao } from '../dominio/serie-numeracao';
import { CriarSerieDto } from './dto/criar-serie.dto';

@Controller('empresas/:empresaId/series-nfse')
@UseGuards(SupabaseAuthGuard, PapeisGuard, PermissoesGuard)
export class SeriesRpsDpsController {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    private readonly criarSerie: CriarSerieUseCase,
    private readonly listarSeries: ListarSeriesUseCase,
  ) {}

  @Get()
  @ExigirPermissao('nfse_emissao:visualizar')
  async listarRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<SerieNumeracao[]> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.listarSeries.executar(empresaId);
  }

  @Post()
  @ExigirPermissao('nfse_emissao:criar')
  async criarRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Body() dto: CriarSerieDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<SerieNumeracao> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.criarSerie.executar({ empresaId, serie: dto.serie });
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
