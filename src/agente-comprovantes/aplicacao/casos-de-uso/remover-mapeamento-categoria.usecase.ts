import { Inject, Injectable } from '@nestjs/common';
import { MAPEAMENTOS_CATEGORIA_CONTA_REPOSITORIO, MapeamentosCategoriaContaRepositorioPort } from '../portas/mapeamentos-categoria-conta-repositorio.port';

@Injectable()
export class RemoverMapeamentoCategoriaUseCase {
  constructor(@Inject(MAPEAMENTOS_CATEGORIA_CONTA_REPOSITORIO) private readonly repositorio: MapeamentosCategoriaContaRepositorioPort) {}

  executar(id: string, empresaId: string): Promise<void> {
    return this.repositorio.remover(id, empresaId);
  }
}
