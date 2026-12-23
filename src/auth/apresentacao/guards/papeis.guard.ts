import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Papel } from '../../dominio/papel';
import { CHAVE_PERMISSAO } from '../decorators/exigir-permissao.decorator';
import { CHAVE_PAPEIS } from '../decorators/papeis.decorator';
import { RequisicaoAutenticada } from '../tipos/requisicao-autenticada';

/**
 * Papel de sistema "operador" representante de cada escopo -- um papel CUSTOMIZADO
 * (nunca é dono, `nuncaRestringe` sempre false) é tratado como equivalente a esse
 * representante só pra decidir se PASSA pelo `@Papeis(...)` da rota, nunca pra decidir
 * autoridade de verdade (isso continua sendo `exigirPosse`/`@ExigirPermissao`, chamados
 * depois). Se a rota já permitia OPERADOR_CONTADOR/OPERADOR_EMPRESA/ADMIN_FINANCEIRO/
 * ADMIN_SUPORTE, ela já pretendia deixar QUALQUER operador daquele escopo passar -- só
 * nunca soube reconhecer um nome customizado.
 */
const OPERADOR_REPRESENTANTE_POR_ESCOPO: Record<string, Papel[]> = {
  contador: [Papel.OPERADOR_CONTADOR],
  empresa: [Papel.OPERADOR_EMPRESA],
  plataforma: [Papel.ADMIN_FINANCEIRO, Papel.ADMIN_SUPORTE],
};

/**
 * Roda depois do SupabaseAuthGuard (precisa de `req.usuario` já populado).
 *
 * Fast-path literal (comportamento 100% inalterado pros 7 papéis de sistema): papel do
 * usuário bate com algum nome da lista -- passa, igual sempre foi.
 *
 * Fallback 1 (papel customizado "classe operador", nunca dono -- `nuncaRestringe` sempre
 * false): se a rota já permitia o representante de sistema do mesmo escopo
 * (OPERADOR_CONTADOR/OPERADOR_EMPRESA/ADMIN_FINANCEIRO/ADMIN_SUPORTE), deixa passar igual
 * -- a rota já pretendia aceitar "qualquer operador desse escopo", só não sabia reconhecer
 * nome customizado. Autoridade de verdade continua sendo decidida depois, por
 * `exigirPosse`/`@ExigirPermissao` no corpo do método -- isso aqui só resolve a CLASSE do
 * papel, nunca substitui a checagem real.
 *
 * Fallback 2 (qualquer escopo, inclusive sem bater no fallback 1): se o literal não
 * bateu, só deixa passar pro `PermissoesGuard` decidir de verdade quando a MESMA rota
 * também declara `@ExigirPermissao(...)`.
 *
 * Rota só com `@Papeis()` (sem representante do escopo na lista e sem `@ExigirPermissao`)
 * continua 100% fechada pra qualquer papel novo -- é onde vivem as ações exclusivas de
 * papel de DONO/sistema (bloquear, excluir, criar plano, conceder crédito).
 */
@Injectable()
export class PapeisGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const papeisPermitidos = this.reflector.getAllAndOverride<Papel[] | undefined>(CHAVE_PAPEIS, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!papeisPermitidos || papeisPermitidos.length === 0) {
      return true; // rota sem @Papeis(...) -- só exige autenticação, não papel específico
    }

    const requisicao = context.switchToHttp().getRequest<RequisicaoAutenticada>();
    const usuario = requisicao.usuario;
    if (papeisPermitidos.includes(usuario.papel)) {
      return true;
    }

    // Papel customizado (nome não bate, literal) de escopo operador -- se a rota já
    // permitia o representante de sistema desse escopo, deixa passar igual. Dono
    // (nuncaRestringe=true) nunca cai aqui -- continua só pelo literal de cima.
    if (!usuario.nuncaRestringe) {
      const representantes = OPERADOR_REPRESENTANTE_POR_ESCOPO[usuario.escopo] ?? [];
      if (representantes.some((papel) => papeisPermitidos.includes(papel))) {
        return true;
      }
    }

    const exigePermissaoGranular = this.reflector.getAllAndOverride<string | undefined>(CHAVE_PERMISSAO, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (exigePermissaoGranular) {
      return true; // PermissoesGuard (roda depois) exige a chave de fato
    }

    throw new ForbiddenException('Sem permissão para este recurso');
  }
}
