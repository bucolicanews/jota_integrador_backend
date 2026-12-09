import { Inject, Injectable } from '@nestjs/common';
import { CONFIGURACOES_LANCAMENTOS_FOLHA_REPOSITORIO, ConfiguracaoLancamentosFolha, ConfiguracoesLancamentosFolhaRepositorioPort } from '../portas/configuracoes-lancamentos-folha-repositorio.port';

@Injectable()
export class BuscarConfiguracaoLancamentosFolhaUseCase {
  constructor(@Inject(CONFIGURACOES_LANCAMENTOS_FOLHA_REPOSITORIO) private readonly repositorio: ConfiguracoesLancamentosFolhaRepositorioPort) {}

  async executar(empresaId: string): Promise<ConfiguracaoLancamentosFolha | null> {
    return this.repositorio.buscarPorEmpresa(empresaId);
  }
}
