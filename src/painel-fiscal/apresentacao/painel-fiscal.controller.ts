import { Controller, ForbiddenException, Get, Inject, UseGuards } from '@nestjs/common';
import { PapeisGuard } from '../../auth/apresentacao/guards/papeis.guard';
import { SupabaseAuthGuard } from '../../auth/apresentacao/guards/supabase-auth.guard';
import { UsuarioAtual } from '../../auth/apresentacao/decorators/usuario-atual.decorator';
import { UsuarioAutenticado } from '../../auth/apresentacao/tipos/requisicao-autenticada';
import { PERMISSOES_REPOSITORIO, PermissoesRepositorioPort } from '../../auth/aplicacao/portas/permissoes-repositorio.port';
import { papelExigeChecagemGranular } from '../../auth/dominio/permissao';
import { ObterPainelFiscalUseCase, PainelFiscal } from '../aplicacao/casos-de-uso/obter-painel-fiscal.usecase';

/**
 * Sem `@Papeis(...)` de propósito, mesmo motivo de EmpresasController.obterInterna(): a
 * identidade de quem pediu (empresaId/contadorId/escopo) resolve sozinha, nunca por nome
 * de papel. A autoridade real é checada manualmente em `obter()` -- `@ExigirPermissao`
 * (PermissoesGuard) só aceita 1 chave, aqui precisa aceitar "das" OU "notas_fiscais" (um
 * operador fiscal pode ter qualquer uma), por isso o check é um PermissoesRepositorioPort
 * direto em vez do guard declarativo. Pedido explícito 2026-12-24: operador só com
 * permissão financeira (contas a pagar/receber/bancos) NUNCA deveria ver dado fiscal.
 */
@Controller('painel-fiscal')
@UseGuards(SupabaseAuthGuard, PapeisGuard)
export class PainelFiscalController {
  constructor(
    @Inject(PERMISSOES_REPOSITORIO) private readonly permissoes: PermissoesRepositorioPort,
    private readonly obterPainelFiscal: ObterPainelFiscalUseCase,
  ) {}

  @Get()
  async obter(@UsuarioAtual() usuarioAtual: UsuarioAutenticado): Promise<PainelFiscal> {
    await this.exigirPermissaoFiscal(usuarioAtual);
    return this.obterPainelFiscal.executar(usuarioAtual);
  }

  /** Dono/sistema (nuncaRestringe) nunca passa por checagem granular -- mesma regra de PermissoesGuard. */
  private async exigirPermissaoFiscal(usuarioAtual: UsuarioAutenticado): Promise<void> {
    if (!papelExigeChecagemGranular(usuarioAtual.nuncaRestringe)) return;

    const temDas = await this.permissoes.usuarioTemPermissao(usuarioAtual.id, 'das:visualizar');
    if (temDas) return;
    const temNotasFiscais = await this.permissoes.usuarioTemPermissao(usuarioAtual.id, 'notas_fiscais:visualizar');
    if (temNotasFiscais) return;

    throw new ForbiddenException('Sem permissão fiscal ("das" ou "notas_fiscais") concedida');
  }
}
