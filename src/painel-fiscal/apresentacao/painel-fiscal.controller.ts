import { Controller, Get, UseGuards } from '@nestjs/common';
import { PapeisGuard } from '../../auth/apresentacao/guards/papeis.guard';
import { SupabaseAuthGuard } from '../../auth/apresentacao/guards/supabase-auth.guard';
import { UsuarioAtual } from '../../auth/apresentacao/decorators/usuario-atual.decorator';
import { UsuarioAutenticado } from '../../auth/apresentacao/tipos/requisicao-autenticada';
import { ObterPainelFiscalUseCase, PainelFiscal } from '../aplicacao/casos-de-uso/obter-painel-fiscal.usecase';

/**
 * Sem `@Papeis(...)`/`@ExigirPermissao(...)` de propósito -- mesmo motivo de
 * EmpresasController.obterInterna(): resolve só pelo vínculo real do token
 * (empresaId/contadorId/escopo), nunca por nome de papel, pra papel customizado também
 * funcionar de ponta a ponta.
 */
@Controller('painel-fiscal')
@UseGuards(SupabaseAuthGuard, PapeisGuard)
export class PainelFiscalController {
  constructor(private readonly obterPainelFiscal: ObterPainelFiscalUseCase) {}

  @Get()
  async obter(@UsuarioAtual() usuarioAtual: UsuarioAutenticado): Promise<PainelFiscal> {
    return this.obterPainelFiscal.executar(usuarioAtual);
  }
}
