import { Inject, Injectable } from '@nestjs/common';
import { RedisService } from '../../../common/redis/redis.service';
import { PERMISSOES_REPOSITORIO, Permissao, PermissoesRepositorioPort } from '../portas/permissoes-repositorio.port';
import { USUARIOS_REPOSITORIO, Usuario, UsuariosRepositorioPort } from '../portas/usuarios-repositorio.port';

export interface PermissoesDoUsuario {
  /** Teto EFETIVO -- override do dono (papel_permissoes_dono) se existir, senão o global (papel_permissoes); catálogo assinalável na UI. */
  catalogoDisponivel: Permissao[];
  /** Concessões de fato (usuario_permissoes). */
  concedidas: Permissao[];
}

// TTL curto, não invalidação explícita -- isso aqui é só o que MenuLateral usa pra
// decidir EXIBIÇÃO (não é a camada de segurança real, ver PermissoesGuard, que nunca
// usa esse cache). Pior caso: até 30s pra refletir uma permissão concedida/revogada.
const TTL_CACHE_SEGUNDOS = 30;

@Injectable()
export class ListarPermissoesUsuarioUseCase {
  constructor(
    @Inject(PERMISSOES_REPOSITORIO) private readonly permissoes: PermissoesRepositorioPort,
    @Inject(USUARIOS_REPOSITORIO) private readonly usuarios: UsuariosRepositorioPort,
    private readonly redis: RedisService,
  ) {}

  async executar(alvo: Usuario): Promise<PermissoesDoUsuario> {
    const chaveCache = `permissoes:usuario:${alvo.id}`;
    const emCache = await this.redis.obter<PermissoesDoUsuario>(chaveCache);
    if (emCache) return emCache;

    const papelId = await this.usuarios.buscarIdPapelPorNome(alvo.papel);
    const [catalogoDisponivel, concedidas] = await Promise.all([
      this.permissoes.obterTetoEfetivo(papelId, alvo.contadorId, alvo.empresaId),
      this.permissoes.listarPermissoesDoUsuario(alvo.id),
    ]);
    const resultado = { catalogoDisponivel, concedidas };

    await this.redis.definir(chaveCache, resultado, TTL_CACHE_SEGUNDOS);
    return resultado;
  }
}
