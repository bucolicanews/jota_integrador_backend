import { BadRequestException, Body, Controller, ForbiddenException, Get, NotFoundException, Param, ParseUUIDPipe, Put, Query, Res, UseGuards, Inject } from '@nestjs/common';
import type { Response } from 'express';
import { ExigirPermissao } from '../../auth/apresentacao/decorators/exigir-permissao.decorator';
import { UsuarioAtual } from '../../auth/apresentacao/decorators/usuario-atual.decorator';
import { PapeisGuard } from '../../auth/apresentacao/guards/papeis.guard';
import { PermissoesGuard } from '../../auth/apresentacao/guards/permissoes.guard';
import { SupabaseAuthGuard } from '../../auth/apresentacao/guards/supabase-auth.guard';
import { UsuarioAutenticado } from '../../auth/apresentacao/tipos/requisicao-autenticada';
import { Papel } from '../../auth/dominio/papel';
import { ExigirModulo } from '../../common/modulos/exigir-modulo.decorator';
import { ModulosGuard } from '../../common/modulos/modulos.guard';
import { Empresa, EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../empresas/aplicacao/portas/empresas-repositorio.port';
import { BuscarConfiguracaoEcdUseCase } from '../aplicacao/casos-de-uso/buscar-configuracao-ecd.usecase';
import { GerarEcdUseCase } from '../aplicacao/casos-de-uso/gerar-ecd.usecase';
import { SalvarConfiguracaoEcdUseCase } from '../aplicacao/casos-de-uso/salvar-configuracao-ecd.usecase';
import { ConfiguracaoEcd } from '../aplicacao/portas/ecd-repositorio.port';
import { SalvarConfiguracaoEcdDto } from './dto/salvar-configuracao-ecd.dto';

@Controller('empresas/:empresaId/sped-contabil')
@UseGuards(SupabaseAuthGuard, PapeisGuard, PermissoesGuard, ModulosGuard)
@ExigirModulo('sped')
export class SpedContabilController {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    private readonly buscarConfiguracao: BuscarConfiguracaoEcdUseCase,
    private readonly salvarConfiguracao: SalvarConfiguracaoEcdUseCase,
    private readonly gerarEcd: GerarEcdUseCase,
  ) {}

  @Get('configuracao-ecd')
  @ExigirPermissao('sped_contabil:visualizar')
  async obterConfiguracaoRota(@Param('empresaId', ParseUUIDPipe) empresaId: string, @UsuarioAtual() usuarioAtual: UsuarioAutenticado): Promise<ConfiguracaoEcd | null> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.buscarConfiguracao.executar(empresaId);
  }

  @Put('configuracao-ecd')
  @ExigirPermissao('sped_contabil:editar')
  async salvarConfiguracaoRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Body() dto: SalvarConfiguracaoEcdDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ ok: true }> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    await this.salvarConfiguracao.executar({
      empresaId,
      uf: dto.uf ?? null,
      inscricaoEstadual: dto.inscricaoEstadual ?? null,
      nire: dto.nire ?? null,
      naturezaJuridica: dto.naturezaJuridica ?? null,
      indicadorGrandePorte: dto.indicadorGrandePorte,
      dataAbertura: dto.dataAbertura ?? null,
      dataEncerramentoExercicioSocial: dto.dataEncerramentoExercicioSocial,
      tipoEscrituracao: dto.tipoEscrituracao,
      atualizadoPor: usuarioAtual.id,
    });
    return { ok: true };
  }

  @Get('ecd')
  @ExigirPermissao('sped_contabil:visualizar')
  async gerarEcdRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Query('ano') anoParam: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
    @Res() res: Response,
  ): Promise<void> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    const ano = Number(anoParam);
    if (!Number.isInteger(ano) || ano < 2000 || ano > 2100) {
      throw new BadRequestException('ano inválido');
    }
    const { conteudo, avisos } = await this.gerarEcd.executar(empresaId, ano);
    res
      .status(200)
      .set({
        'Content-Type': 'text/plain; charset=ISO-8859-1',
        'Content-Disposition': `attachment; filename="ecd-${ano}.txt"`,
        'X-Avisos-Geracao': encodeURIComponent(JSON.stringify(avisos)),
        'Access-Control-Expose-Headers': 'X-Avisos-Geracao',
      })
      .send(Buffer.from(conteudo, 'latin1'));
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
