import { Inject, Injectable } from '@nestjs/common';
import { CONFIGURACOES_LANCAMENTOS_FOLHA_REPOSITORIO, ConfiguracoesLancamentosFolhaRepositorioPort, DadosSalvarConfiguracaoLancamentosFolha } from '../portas/configuracoes-lancamentos-folha-repositorio.port';

@Injectable()
export class SalvarConfiguracaoLancamentosFolhaUseCase {
  constructor(@Inject(CONFIGURACOES_LANCAMENTOS_FOLHA_REPOSITORIO) private readonly repositorio: ConfiguracoesLancamentosFolhaRepositorioPort) {}

  async executar(dados: DadosSalvarConfiguracaoLancamentosFolha): Promise<void> {
    return this.repositorio.salvar(dados);
  }
}
