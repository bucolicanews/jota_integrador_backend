import { Inject, Injectable } from '@nestjs/common';
import { AGENTE_IA_PRECOS_TOKENS_REPOSITORIO, AgenteIaPrecosTokensRepositorioPort, DadosPrecoTokenLlm, PrecoTokenLlm } from '../portas/agente-ia-precos-tokens-repositorio.port';

/** Upsert por (provedorLlm, modelo) -- SUPER_ADMIN corrige o preço a qualquer momento; execuções já concluídas mantêm o custo congelado em agente_execucoes.creditos_debitados (nunca recalculado retroativamente, mesmo princípio de comissao_pct em cobrancas_honorarios). */
@Injectable()
export class DefinirPrecoTokenUseCase {
  constructor(@Inject(AGENTE_IA_PRECOS_TOKENS_REPOSITORIO) private readonly precos: AgenteIaPrecosTokensRepositorioPort) {}

  async executar(dados: DadosPrecoTokenLlm): Promise<PrecoTokenLlm> {
    return this.precos.definir(dados);
  }
}
