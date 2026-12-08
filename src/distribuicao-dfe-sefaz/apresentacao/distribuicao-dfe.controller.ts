import { BadRequestException, Controller, ForbiddenException, Get, Inject, NotFoundException, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { ExigirPermissao } from '../../auth/apresentacao/decorators/exigir-permissao.decorator';
import { UsuarioAtual } from '../../auth/apresentacao/decorators/usuario-atual.decorator';
import { PapeisGuard } from '../../auth/apresentacao/guards/papeis.guard';
import { PermissoesGuard } from '../../auth/apresentacao/guards/permissoes.guard';
import { SupabaseAuthGuard } from '../../auth/apresentacao/guards/supabase-auth.guard';
import { UsuarioAutenticado } from '../../auth/apresentacao/tipos/requisicao-autenticada';
import { Papel } from '../../auth/dominio/papel';
import { AuditoriaService } from '../../common/auditoria/auditoria.service';
import { ModulosGuard } from '../../common/modulos/modulos.guard';
import { CERTIFICADOS_REPOSITORIO, CertificadosRepositorioPort } from '../../certificados/aplicacao/portas/certificados-repositorio.port';
import { Empresa, EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../empresas/aplicacao/portas/empresas-repositorio.port';
import { EstadoDistribuicaoDfe } from '../aplicacao/portas/distribuicao-dfe-estado-repositorio.port';
import { ObterStatusDistribuicaoDfeUseCase } from '../aplicacao/casos-de-uso/obter-status-distribuicao-dfe.usecase';
import { SincronizarDistribuicaoDfeEmpresaUseCase } from '../aplicacao/casos-de-uso/sincronizar-distribuicao-dfe-empresa.usecase';

/**
 * Puxada automática é 100% cron-driven (DistribuicaoDfeSincronizacaoCron) -- nenhuma rota
 * aqui dispara a chamada SOAP a partir de uma ação de usuário no caminho normal. O
 * endpoint de sincronizar é só apoio/debug (suporte interno), nunca pensado pro frontend
 * chamar na rotina -- documentado assim de propósito, não é a forma esperada de uso.
 */
@Controller('empresas/:empresaId/notas-fiscais/distribuicao-dfe')
@UseGuards(SupabaseAuthGuard, PapeisGuard, PermissoesGuard, ModulosGuard)
export class DistribuicaoDfeController {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(CERTIFICADOS_REPOSITORIO) private readonly certificadosRepositorio: CertificadosRepositorioPort,
    private readonly obterStatus: ObterStatusDistribuicaoDfeUseCase,
    private readonly sincronizarEmpresa: SincronizarDistribuicaoDfeEmpresaUseCase,
    private readonly auditoria: AuditoriaService,
  ) {}

  @Get('status')
  @ExigirPermissao('notas_fiscais:visualizar')
  async obterStatusRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<EstadoDistribuicaoDfe | null> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.obterStatus.executar(empresaId);
  }

  @Post('sincronizar')
  @ExigirPermissao('notas_fiscais:editar')
  async sincronizarRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ ok: true; notasImportadas: number }> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);

    // SincronizarDistribuicaoDfeEmpresaUseCase só loga e retorna silenciosamente sem
    // certificado (comportamento certo pro cron, que já filtra o candidate-set antes) --
    // aqui, no trigger manual, isso enganaria o usuário com um "ok" que não fez nada.
    const refs = await this.certificadosRepositorio.buscarRefsAtivoPorEmpresa(empresaId);
    if (!refs) {
      throw new BadRequestException('Empresa sem certificado digital próprio (A1) ativo -- cadastre um em Certificados pra habilitar a importação automática');
    }

    const { notasImportadas } = await this.sincronizarEmpresa.executar(empresaId);
    await this.auditoria.registrar({
      usuarioId: usuarioAtual.id,
      empresaId,
      acao: 'SINCRONIZAR_DISTRIBUICAO_DFE_MANUAL',
      recurso: `distribuicao_dfe_estado:${empresaId}`,
      dadosNovos: { notasImportadas },
    });
    return { ok: true, notasImportadas };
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
