import { Body, Controller, ForbiddenException, Inject, NotFoundException, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { UsuarioAtual } from '../../auth/apresentacao/decorators/usuario-atual.decorator';
import { PapeisGuard } from '../../auth/apresentacao/guards/papeis.guard';
import { SupabaseAuthGuard } from '../../auth/apresentacao/guards/supabase-auth.guard';
import { UsuarioAutenticado } from '../../auth/apresentacao/tipos/requisicao-autenticada';
import { Papel } from '../../auth/dominio/papel';
import { EMPRESAS_REPOSITORIO, Empresa, EmpresasRepositorioPort } from '../../empresas/aplicacao/portas/empresas-repositorio.port';
import { AplicarConfiguracaoLancamentosPadraoUseCase } from '../aplicacao/casos-de-uso/aplicar-configuracao-lancamentos-padrao.usecase';
import { AplicarConfiguracaoLancamentosPadraoDto } from './dto/aplicar-configuracao-lancamentos-padrao.dto';

/**
 * Rota-irmã de PlanoContasController (mesmo prefixo) -- vive em módulo separado porque o
 * usecase cruza 6 domínios (DAS/NF/NFS-e/Folha/eSocial/Contratos), e PlanoDeContasModule
 * não deveria importar todos eles só por causa desta ação pontual.
 */
@Controller('empresas/:empresaId/plano-contas')
@UseGuards(SupabaseAuthGuard, PapeisGuard)
export class AplicarConfiguracaoLancamentosPadraoController {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    private readonly aplicarConfiguracaoPadrao: AplicarConfiguracaoLancamentosPadraoUseCase,
  ) {}

  @Post('aplicar-configuracao-padrao')
  async aplicar(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Body() dto: AplicarConfiguracaoLancamentosPadraoDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ ok: true }> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosseDeContador(usuarioAtual, empresa);

    await this.aplicarConfiguracaoPadrao.executar(empresaId, dto.modelo, usuarioAtual.id);
    return { ok: true };
  }

  private async buscarEmpresaOuFalhar(empresaId: string): Promise<Empresa> {
    const empresa = await this.empresasRepositorio.buscarPorId(empresaId);
    if (!empresa) {
      throw new NotFoundException('Empresa não encontrada');
    }
    return empresa;
  }

  /** Mesma regra de exigirPosseDeContador em PlanoContasController -- escrita no plano de contas é trabalho de escritório, não do empresário-cliente. */
  private exigirPosseDeContador(usuarioAtual: UsuarioAutenticado, empresa: Empresa): void {
    const ehContadorDono = usuarioAtual.contadorId !== null && usuarioAtual.contadorId === empresa.contadorId;
    const ehPlataformaNaPropria = usuarioAtual.escopo === 'plataforma' && empresa.tipo === 'interna_plataforma';
    if (usuarioAtual.papel !== Papel.SUPER_ADMIN && !ehContadorDono && !ehPlataformaNaPropria) {
      throw new ForbiddenException('Sem autoridade sobre esta empresa');
    }
  }
}
