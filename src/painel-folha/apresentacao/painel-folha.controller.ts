import { Controller, ForbiddenException, Get, Inject, UseGuards } from '@nestjs/common';
import { PapeisGuard } from '../../auth/apresentacao/guards/papeis.guard';
import { SupabaseAuthGuard } from '../../auth/apresentacao/guards/supabase-auth.guard';
import { UsuarioAtual } from '../../auth/apresentacao/decorators/usuario-atual.decorator';
import { UsuarioAutenticado } from '../../auth/apresentacao/tipos/requisicao-autenticada';
import { PERMISSOES_REPOSITORIO, PermissoesRepositorioPort } from '../../auth/aplicacao/portas/permissoes-repositorio.port';
import { papelExigeChecagemGranular } from '../../auth/dominio/permissao';
import { ObterPainelFolhaUseCase, PainelFolha } from '../aplicacao/casos-de-uso/obter-painel-folha.usecase';

/**
 * Mesmo padrão de PainelFiscalController: sem `@Papeis(...)`, identidade resolve sozinha
 * (empresaId/contadorId/escopo). `@ExigirPermissao` só aceita 1 chave -- aqui precisa "folha"
 * OU "eSocial" (operador pode ter qualquer uma), por isso o check é um PermissoesRepositorioPort
 * direto em vez do guard declarativo.
 */
@Controller('painel-folha')
@UseGuards(SupabaseAuthGuard, PapeisGuard)
export class PainelFolhaController {
  constructor(
    @Inject(PERMISSOES_REPOSITORIO) private readonly permissoes: PermissoesRepositorioPort,
    private readonly obterPainelFolha: ObterPainelFolhaUseCase,
  ) {}

  @Get()
  async obter(@UsuarioAtual() usuarioAtual: UsuarioAutenticado): Promise<PainelFolha> {
    await this.exigirPermissaoFolha(usuarioAtual);
    return this.obterPainelFolha.executar(usuarioAtual);
  }

  /** Dono/sistema (nuncaRestringe) nunca passa por checagem granular -- mesma regra de PermissoesGuard. */
  private async exigirPermissaoFolha(usuarioAtual: UsuarioAutenticado): Promise<void> {
    if (!papelExigeChecagemGranular(usuarioAtual.nuncaRestringe)) return;

    const temFolha = await this.permissoes.usuarioTemPermissao(usuarioAtual.id, 'folha_pagamento:visualizar');
    if (temFolha) return;
    const temEsocial = await this.permissoes.usuarioTemPermissao(usuarioAtual.id, 'esocial:visualizar');
    if (temEsocial) return;

    throw new ForbiddenException('Sem permissão de folha ("folha_pagamento" ou "esocial") concedida');
  }
}
