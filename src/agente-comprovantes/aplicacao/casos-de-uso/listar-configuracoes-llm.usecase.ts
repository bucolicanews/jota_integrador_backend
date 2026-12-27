import { Inject, Injectable } from '@nestjs/common';
import { CofreCriptografiaService } from '../../../common/cofre/cofre-criptografia.service';
import { ProvedorLlm } from '../../dominio/configuracao-agente-comprovantes';
import { CONFIGURACOES_LLM_REPOSITORIO, ConfiguracoesLlmRepositorioPort } from '../portas/configuracoes-llm-repositorio.port';

export interface ConfiguracaoLlmParaExibicao {
  id: string;
  provedorLlm: ProvedorLlm;
  modelo: string | null;
  /** Decifrada -- mesmo padrão de ObterCredenciaisEmpresaUseCase, volta em claro só pro dono/contador reeditar. */
  chaveApi: string;
  ordem: number;
  ativo: boolean;
}

/** Cadeia inteira (ativos e inativos) ordenada por `ordem` -- a tela de configuração mostra todos. */
@Injectable()
export class ListarConfiguracoesLlmUseCase {
  constructor(
    @Inject(CONFIGURACOES_LLM_REPOSITORIO) private readonly repositorio: ConfiguracoesLlmRepositorioPort,
    private readonly cofre: CofreCriptografiaService,
  ) {}

  async executar(empresaId: string): Promise<ConfiguracaoLlmParaExibicao[]> {
    const configuracoes = await this.repositorio.listarPorEmpresa(empresaId);
    return configuracoes.map((c) => ({
      id: c.id,
      provedorLlm: c.provedorLlm,
      modelo: c.modelo,
      chaveApi: this.cofre.decifrar(c.chaveApiCifrada).toString('utf-8'),
      ordem: c.ordem,
      ativo: c.ativo,
    }));
  }
}
