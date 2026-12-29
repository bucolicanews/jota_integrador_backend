import { Inject, Injectable } from '@nestjs/common';
import { AGENTE_IA_PRECOS_TOKENS_REPOSITORIO, AgenteIaPrecosTokensRepositorioPort, PrecoTokenLlm } from '../portas/agente-ia-precos-tokens-repositorio.port';

@Injectable()
export class ListarPrecosTokenUseCase {
  constructor(@Inject(AGENTE_IA_PRECOS_TOKENS_REPOSITORIO) private readonly precos: AgenteIaPrecosTokensRepositorioPort) {}

  async executar(): Promise<PrecoTokenLlm[]> {
    return this.precos.listar();
  }
}
