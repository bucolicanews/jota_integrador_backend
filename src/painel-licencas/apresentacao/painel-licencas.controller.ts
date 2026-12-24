import { Controller, ForbiddenException, Get, Inject, NotFoundException, Param, ParseUUIDPipe, UseGuards } from '@nestjs/common';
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
import { ObterPainelLicencasUseCase, PainelLicencas } from '../aplicacao/casos-de-uso/obter-painel-licencas.usecase';

/**
 * Mesma autoridade isolada de LicencasController -- se o usuário tem posse do :empresaId
 * (própria empresa, ou a interna_contador/interna_plataforma do próprio vínculo), também
 * vê a carteira inteira dela quando esse :empresaId FOR a empresa própria de um contador/
 * plataforma (nunca a de uma empresa-cliente -- essa nunca tem carteira).
 */
@Controller('empresas/:empresaId/painel-licencas')
@UseGuards(SupabaseAuthGuard, PapeisGuard, PermissoesGuard, ModulosGuard)
@ExigirModulo('licencas')
export class PainelLicencasController {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    private readonly obterPainelLicencas: ObterPainelLicencasUseCase,
  ) {}

  @Get()
  @ExigirPermissao('licencas:visualizar')
  async obter(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<PainelLicencas> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosseIsolada(usuarioAtual, empresa);

    const contadorIdCarteira =
      usuarioAtual.escopo === 'plataforma' && empresa.tipo === 'interna_plataforma'
        ? empresa.contadorId
        : usuarioAtual.contadorId && empresa.tipo === 'interna_contador'
          ? usuarioAtual.contadorId
          : null;

    return this.obterPainelLicencas.executar(empresa, contadorIdCarteira);
  }

  private async buscarEmpresaOuFalhar(empresaId: string): Promise<Empresa> {
    const empresa = await this.empresasRepositorio.buscarPorId(empresaId);
    if (!empresa) throw new NotFoundException('Empresa não encontrada');
    return empresa;
  }

  /** Cópia de LicencasController.exigirPosseIsolada -- mesma autoridade, mesmo motivo (ver comentário da classe lá). */
  private exigirPosseIsolada(usuarioAtual: UsuarioAutenticado, empresa: Empresa): void {
    if (usuarioAtual.papel === Papel.SUPER_ADMIN) return;
    if (usuarioAtual.contadorId !== null && usuarioAtual.contadorId === empresa.contadorId && empresa.tipo === 'interna_contador') return;
    if (usuarioAtual.empresaId !== null && usuarioAtual.empresaId === empresa.id) return;
    if (usuarioAtual.escopo === 'plataforma' && empresa.tipo === 'interna_plataforma') return;
    throw new ForbiddenException('Sem autoridade sobre o painel de licenças desta empresa');
  }
}
