import { Inject, Injectable } from '@nestjs/common';
import { ASSINATURAS_REPOSITORIO, AssinaturasRepositorioPort } from '../../../assinaturas/aplicacao/portas/assinaturas-repositorio.port';
import { PLANOS_REPOSITORIO, PlanosRepositorioPort } from '../../../planos/aplicacao/portas/planos-repositorio.port';
import { InfoPapel } from '../../dominio/papel';
import { papelExigeChecagemGranular } from '../../dominio/permissao';
import { PERMISSOES_REPOSITORIO, PermissoesRepositorioPort } from '../portas/permissoes-repositorio.port';

/**
 * Concede o teto efetivo de um papel (+ permissões padrão do plano, se escopo empresa) a
 * um usuário -- mesma lógica usada tanto na criação de usuário quanto numa troca de papel
 * de um usuário já existente (extraído de `CriarUsuarioUseCase` pra não duplicar).
 * Só concede (nunca revoga) -- quem chama decide se precisa limpar concessões antigas antes.
 */
@Injectable()
export class AplicarTetoPapelService {
  constructor(
    @Inject(PERMISSOES_REPOSITORIO) private readonly permissoesRepositorio: PermissoesRepositorioPort,
    @Inject(ASSINATURAS_REPOSITORIO) private readonly assinaturasRepositorio: AssinaturasRepositorioPort,
    @Inject(PLANOS_REPOSITORIO) private readonly planosRepositorio: PlanosRepositorioPort,
  ) {}

  async aplicar(
    infoPapel: InfoPapel,
    contadorId: string | null,
    empresaId: string | null,
    usuarioId: string,
  ): Promise<void> {
    if (!papelExigeChecagemGranular(infoPapel.nuncaRestringe)) {
      return; // dono/plataforma nunca restrito por permissão granular -- nada a conceder
    }

    const teto = await this.permissoesRepositorio.obterTetoEfetivo(infoPapel.id, contadorId, empresaId);
    const permissoesAConceder = new Map(teto.map((permissao) => [permissao.chave, permissao.id]));

    // Todo funcionário de escopo empresa (OPERADOR_EMPRESA de sistema OU papel customizado
    // que a própria EMPRESARIO_DONO criou) também herda o que o PLANO da empresa define
    // como padrão (ver "Editar plano" > permissões incluídas), em cima do teto do papel.
    // Falha silenciosa se a empresa não tiver assinatura ativa ainda -- não é motivo pra
    // travar a troca de papel/criação de usuário.
    if (infoPapel.escopo === 'empresa' && empresaId) {
      const assinatura = await this.assinaturasRepositorio.buscarAtivaPorEmpresa(empresaId);
      if (assinatura) {
        const plano = await this.planosRepositorio.buscarPorId(assinatura.planoId);
        if (plano && plano.permissoesPadrao.length > 0) {
          const catalogo = await this.permissoesRepositorio.listarCatalogoPermissoes();
          for (const chave of plano.permissoesPadrao) {
            const permissao = catalogo.find((p) => p.chave === chave);
            if (permissao) permissoesAConceder.set(chave, permissao.id);
          }
        }
      }
    }

    for (const permissaoId of permissoesAConceder.values()) {
      await this.permissoesRepositorio.conceder(usuarioId, permissaoId, usuarioId);
    }
  }
}
