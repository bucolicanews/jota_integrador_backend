import { Body, Controller, ForbiddenException, Get, Inject, NotFoundException, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { Papeis } from '../../auth/apresentacao/decorators/papeis.decorator';
import { UsuarioAtual } from '../../auth/apresentacao/decorators/usuario-atual.decorator';
import { PapeisGuard } from '../../auth/apresentacao/guards/papeis.guard';
import { SupabaseAuthGuard } from '../../auth/apresentacao/guards/supabase-auth.guard';
import { UsuarioAutenticado } from '../../auth/apresentacao/tipos/requisicao-autenticada';
import { ehPapelDePlataforma, Papel } from '../../auth/dominio/papel';
import { CreditarCreditosUseCase } from '../../creditos/aplicacao/casos-de-uso/creditar-creditos.usecase';
import { DebitarCreditosManualUseCase } from '../../creditos/aplicacao/casos-de-uso/debitar-creditos-manual.usecase';
import { ListarMovimentosUseCase } from '../../creditos/aplicacao/casos-de-uso/listar-movimentos.usecase';
import { ObterSaldoUseCase } from '../../creditos/aplicacao/casos-de-uso/obter-saldo.usecase';
import { MovimentoCredito } from '../../creditos/aplicacao/portas/creditos-repositorio.port';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../empresas/aplicacao/portas/empresas-repositorio.port';
import { AjustarCreditosContadorDto } from './dto/ajustar-creditos-contador.dto';

/**
 * "Carteira do contador" não é um saldo à parte -- é o saldo de créditos da EMPRESA
 * INTERNA do contador (tipo='interna_contador', a contabilidade dele mesmo), o mesmo
 * saldo gastável em consultas SERPRO e mostrado em `/creditos` pro contador. Essa rota
 * só resolve "qual empresa é essa" a partir do contadorId e delega pro módulo creditos/
 * (mesmas funções atômicas, mesmo RLS, mesma auditoria -- não duplica nada).
 *
 * Versão anterior (2026-12-20) tinha tabela própria (creditos_saldo_contador) separada
 * da empresa, só ledger administrativo sem uso real -- revertido no mesmo dia porque o
 * crédito dado pelo admin precisa ser gastável de verdade, não só um número decorativo.
 */
@Controller('contadores/:contadorId/creditos')
@UseGuards(SupabaseAuthGuard, PapeisGuard)
export class CreditosContadorController {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    private readonly obterSaldo: ObterSaldoUseCase,
    private readonly listarMovimentos: ListarMovimentosUseCase,
    private readonly creditarCreditos: CreditarCreditosUseCase,
    private readonly debitarCreditosManual: DebitarCreditosManualUseCase,
  ) {}

  @Get('saldo')
  async saldo(
    @Param('contadorId', ParseUUIDPipe) contadorId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ saldo: number }> {
    this.exigirPosse(usuarioAtual, contadorId);
    const empresaId = await this.resolverEmpresaInterna(contadorId);
    return { saldo: await this.obterSaldo.executar(empresaId) };
  }

  @Get('movimentos')
  async movimentos(
    @Param('contadorId', ParseUUIDPipe) contadorId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<MovimentoCredito[]> {
    this.exigirPosse(usuarioAtual, contadorId);
    const empresaId = await this.resolverEmpresaInterna(contadorId);
    return this.listarMovimentos.executar(empresaId);
  }

  @Post('creditar')
  @Papeis(Papel.SUPER_ADMIN, Papel.ADMIN_FINANCEIRO)
  async creditar(
    @Param('contadorId', ParseUUIDPipe) contadorId: string,
    @Body() dto: AjustarCreditosContadorDto,
  ): Promise<{ saldo: number }> {
    const empresaId = await this.resolverEmpresaInterna(contadorId);
    return { saldo: await this.creditarCreditos.executar(contadorId, empresaId, dto.quantidade, dto.motivo) };
  }

  @Post('debitar')
  @Papeis(Papel.SUPER_ADMIN, Papel.ADMIN_FINANCEIRO)
  async debitar(
    @Param('contadorId', ParseUUIDPipe) contadorId: string,
    @Body() dto: AjustarCreditosContadorDto,
  ): Promise<{ saldo: number }> {
    const empresaId = await this.resolverEmpresaInterna(contadorId);
    return { saldo: await this.debitarCreditosManual.executar(contadorId, empresaId, dto.quantidade, dto.motivo) };
  }

  /** Leitura: plataforma, ou o próprio contador vendo a própria carteira. */
  private exigirPosse(usuarioAtual: UsuarioAutenticado, contadorId: string): void {
    if (ehPapelDePlataforma(usuarioAtual.escopo)) return;
    if (usuarioAtual.contadorId === contadorId) return;
    throw new ForbiddenException('Sem autoridade sobre os créditos deste contador');
  }

  private async resolverEmpresaInterna(contadorId: string): Promise<string> {
    const empresa = await this.empresasRepositorio.buscarEmpresaInternaDoContador(contadorId);
    if (!empresa) {
      throw new NotFoundException('Empresa interna do contador não encontrada');
    }
    return empresa.id;
  }
}
