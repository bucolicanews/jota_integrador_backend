import { Inject, Injectable } from '@nestjs/common';
import { ConfiguracaoLancamentosNfse, NOTAS_FISCAIS_EMITIDAS_REPOSITORIO, NotasFiscaisEmitidasRepositorioPort } from '../portas/notas-fiscais-emitidas-repositorio.port';

@Injectable()
export class BuscarConfiguracaoLancamentosNfseUseCase {
  constructor(@Inject(NOTAS_FISCAIS_EMITIDAS_REPOSITORIO) private readonly repositorio: NotasFiscaisEmitidasRepositorioPort) {}

  async executar(empresaId: string): Promise<ConfiguracaoLancamentosNfse | null> {
    return this.repositorio.buscarConfiguracaoLancamentos(empresaId);
  }
}
