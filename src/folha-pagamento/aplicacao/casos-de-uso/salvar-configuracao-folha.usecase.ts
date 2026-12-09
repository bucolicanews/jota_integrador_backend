import { Inject, Injectable } from '@nestjs/common';
import { CONFIGURACOES_FOLHA_REPOSITORIO, ConfiguracoesFolhaRepositorioPort, DadosSalvarConfiguracaoFolha } from '../portas/configuracoes-folha-repositorio.port';

@Injectable()
export class SalvarConfiguracaoFolhaUseCase {
  constructor(@Inject(CONFIGURACOES_FOLHA_REPOSITORIO) private readonly repositorio: ConfiguracoesFolhaRepositorioPort) {}

  async executar(dados: DadosSalvarConfiguracaoFolha): Promise<void> {
    return this.repositorio.salvar(dados);
  }
}
