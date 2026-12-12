import { Inject, Injectable } from '@nestjs/common';
import { BlocoContrato, CONTRATOS_REPOSITORIO, ContratosRepositorioPort, DadosBlocoContrato } from '../portas/contratos-repositorio.port';

@Injectable()
export class CriarBlocoContratoUseCase {
  constructor(@Inject(CONTRATOS_REPOSITORIO) private readonly repositorio: ContratosRepositorioPort) {}

  async executar(dados: DadosBlocoContrato): Promise<BlocoContrato> {
    return this.repositorio.criarBloco(dados);
  }
}
