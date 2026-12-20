import { Body, Controller, ForbiddenException, Get, Inject, NotFoundException, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { Papeis } from '../../auth/apresentacao/decorators/papeis.decorator';
import { UsuarioAtual } from '../../auth/apresentacao/decorators/usuario-atual.decorator';
import { PapeisGuard } from '../../auth/apresentacao/guards/papeis.guard';
import { SupabaseAuthGuard } from '../../auth/apresentacao/guards/supabase-auth.guard';
import { UsuarioAutenticado } from '../../auth/apresentacao/tipos/requisicao-autenticada';
import { ehPapelDePlataforma, Papel } from '../../auth/dominio/papel';
import { CONTADORES_REPOSITORIO, ContadoresRepositorioPort } from '../../contadores/aplicacao/portas/contadores-repositorio.port';
import { CreditarCreditosContadorUseCase } from '../aplicacao/casos-de-uso/creditar-creditos-contador.usecase';
import { DebitarCreditosContadorUseCase } from '../aplicacao/casos-de-uso/debitar-creditos-contador.usecase';
import { ListarMovimentosContadorUseCase } from '../aplicacao/casos-de-uso/listar-movimentos-contador.usecase';
import { ObterSaldoContadorUseCase } from '../aplicacao/casos-de-uso/obter-saldo-contador.usecase';
import { MovimentoCreditoContador } from '../aplicacao/portas/creditos-contador-repositorio.port';
import { AjustarCreditosContadorDto } from './dto/ajustar-creditos-contador.dto';

/**
 * Carteira de créditos do PRÓPRIO contador -- totalmente separada da carteira de cada
 * empresa dele (ver creditos/creditos.controller.ts). Ledger administrativo só: nenhum
 * caso de uso consome daqui sozinho, ajuste é sempre manual e exclusivo da plataforma
 * (contador nunca ajusta o próprio saldo, mesma regra de creditos/).
 */
@Controller('contadores/:contadorId/creditos')
@UseGuards(SupabaseAuthGuard, PapeisGuard)
export class CreditosContadorController {
  constructor(
    @Inject(CONTADORES_REPOSITORIO) private readonly contadoresRepositorio: ContadoresRepositorioPort,
    private readonly obterSaldo: ObterSaldoContadorUseCase,
    private readonly listarMovimentos: ListarMovimentosContadorUseCase,
    private readonly creditarCreditos: CreditarCreditosContadorUseCase,
    private readonly debitarCreditos: DebitarCreditosContadorUseCase,
  ) {}

  @Get('saldo')
  async saldo(
    @Param('contadorId', ParseUUIDPipe) contadorId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ saldo: number }> {
    this.exigirPosse(usuarioAtual, contadorId);
    return { saldo: await this.obterSaldo.executar(contadorId) };
  }

  @Get('movimentos')
  async movimentos(
    @Param('contadorId', ParseUUIDPipe) contadorId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<MovimentoCreditoContador[]> {
    this.exigirPosse(usuarioAtual, contadorId);
    return this.listarMovimentos.executar(contadorId);
  }

  @Post('creditar')
  @Papeis(Papel.SUPER_ADMIN, Papel.ADMIN_FINANCEIRO)
  async creditar(
    @Param('contadorId', ParseUUIDPipe) contadorId: string,
    @Body() dto: AjustarCreditosContadorDto,
  ): Promise<{ saldo: number }> {
    await this.exigirContadorExiste(contadorId);
    return { saldo: await this.creditarCreditos.executar(contadorId, dto.quantidade, dto.motivo) };
  }

  @Post('debitar')
  @Papeis(Papel.SUPER_ADMIN, Papel.ADMIN_FINANCEIRO)
  async debitar(
    @Param('contadorId', ParseUUIDPipe) contadorId: string,
    @Body() dto: AjustarCreditosContadorDto,
  ): Promise<{ saldo: number }> {
    await this.exigirContadorExiste(contadorId);
    return { saldo: await this.debitarCreditos.executar(contadorId, dto.quantidade, dto.motivo) };
  }

  /** Leitura: plataforma, ou o próprio contador vendo a própria carteira. */
  private exigirPosse(usuarioAtual: UsuarioAutenticado, contadorId: string): void {
    if (ehPapelDePlataforma(usuarioAtual.escopo)) return;
    if (usuarioAtual.contadorId === contadorId) return;
    throw new ForbiddenException('Sem autoridade sobre os créditos deste contador');
  }

  private async exigirContadorExiste(contadorId: string): Promise<void> {
    const contador = await this.contadoresRepositorio.buscarPorId(contadorId);
    if (!contador) {
      throw new NotFoundException('Contador não encontrado');
    }
  }
}
