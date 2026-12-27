import { Inject, Injectable } from '@nestjs/common';
import { CofreCriptografiaService } from '../../../common/cofre/cofre-criptografia.service';
import { ProvedorLlm } from '../../dominio/configuracao-agente-comprovantes';
import { CONFIGURACAO_AGENTE_COMPROVANTES_REPOSITORIO, ConfiguracaoAgenteComprovantesRepositorioPort } from '../portas/configuracao-agente-comprovantes-repositorio.port';

export interface ConfiguracaoAgenteParaExibicao {
  provedorLlm: ProvedorLlm;
  /** Decifrada -- mesmo padrão de ObterCredenciaisEmpresaUseCase (senha de portal externo também volta em claro pro dono/contador reeditar, mascarada só no campo do frontend). */
  chaveApi: string;
  contaCaixaBancoPadraoId: string | null;
  ativo: boolean;
}

@Injectable()
export class ObterConfiguracaoAgenteUseCase {
  constructor(
    @Inject(CONFIGURACAO_AGENTE_COMPROVANTES_REPOSITORIO) private readonly repositorio: ConfiguracaoAgenteComprovantesRepositorioPort,
    private readonly cofre: CofreCriptografiaService,
  ) {}

  async executar(empresaId: string): Promise<ConfiguracaoAgenteParaExibicao | null> {
    const configuracao = await this.repositorio.obterPorEmpresa(empresaId);
    if (!configuracao) return null;

    return {
      provedorLlm: configuracao.provedorLlm,
      chaveApi: this.cofre.decifrar(configuracao.chaveApiCifrada).toString('utf-8'),
      contaCaixaBancoPadraoId: configuracao.contaCaixaBancoPadraoId,
      ativo: configuracao.ativo,
    };
  }
}
