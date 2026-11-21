import { Inject, Injectable } from '@nestjs/common';
import { PRECOS_SERVICOS_REPOSITORIO, PrecosServicosRepositorioPort } from '../portas/precos-servicos-repositorio.port';

@Injectable()
export class ObterPrecoServicoUseCase {
  constructor(
    @Inject(PRECOS_SERVICOS_REPOSITORIO) private readonly repositorio: PrecosServicosRepositorioPort,
  ) {}

  /** 0 se o serviço não tiver preço configurado ainda -- nunca bloqueia emissão por falta de config. */
  async executar(servicoCodigo: string): Promise<number> {
    const preco = await this.repositorio.buscarPorCodigo(servicoCodigo);
    if (!preco || !preco.ativo) return 0;
    return preco.quantidadeCreditos;
  }
}
