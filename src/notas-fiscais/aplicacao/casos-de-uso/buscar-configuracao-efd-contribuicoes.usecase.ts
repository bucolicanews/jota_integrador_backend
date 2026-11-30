import { Inject, Injectable } from '@nestjs/common';
import { ConfiguracaoEfdContribuicoes, EFD_CONTRIBUICOES_REPOSITORIO, EfdContribuicoesRepositorioPort } from '../portas/efd-contribuicoes-repositorio.port';

@Injectable()
export class BuscarConfiguracaoEfdContribuicoesUseCase {
  constructor(@Inject(EFD_CONTRIBUICOES_REPOSITORIO) private readonly repositorio: EfdContribuicoesRepositorioPort) {}

  async executar(empresaId: string): Promise<ConfiguracaoEfdContribuicoes | null> {
    return this.repositorio.buscarConfiguracao(empresaId);
  }
}
