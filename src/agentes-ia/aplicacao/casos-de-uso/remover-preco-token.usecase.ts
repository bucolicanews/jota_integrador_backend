import { Inject, Injectable } from '@nestjs/common';
import { AGENTE_IA_PRECOS_TOKENS_REPOSITORIO, AgenteIaPrecosTokensRepositorioPort } from '../portas/agente-ia-precos-tokens-repositorio.port';

@Injectable()
export class RemoverPrecoTokenUseCase {
  constructor(@Inject(AGENTE_IA_PRECOS_TOKENS_REPOSITORIO) private readonly precos: AgenteIaPrecosTokensRepositorioPort) {}

  async executar(id: string): Promise<void> {
    return this.precos.remover(id);
  }
}
