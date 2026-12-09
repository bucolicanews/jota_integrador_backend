import { Inject, Injectable } from '@nestjs/common';
import { CONFIGURACOES_FOLHA_REPOSITORIO, ConfiguracaoFolhaPagamento, ConfiguracoesFolhaRepositorioPort } from '../portas/configuracoes-folha-repositorio.port';

@Injectable()
export class BuscarConfiguracaoFolhaUseCase {
  constructor(@Inject(CONFIGURACOES_FOLHA_REPOSITORIO) private readonly repositorio: ConfiguracoesFolhaRepositorioPort) {}

  async executar(empresaId: string): Promise<ConfiguracaoFolhaPagamento | null> {
    return this.repositorio.buscarPorEmpresa(empresaId);
  }
}
