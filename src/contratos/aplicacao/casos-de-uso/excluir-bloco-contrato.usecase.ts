import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { CONTRATOS_REPOSITORIO, ContratosRepositorioPort } from '../portas/contratos-repositorio.port';

@Injectable()
export class ExcluirBlocoContratoUseCase {
  constructor(@Inject(CONTRATOS_REPOSITORIO) private readonly repositorio: ContratosRepositorioPort) {}

  async executar(id: string, empresaId: string): Promise<void> {
    const bloco = await this.repositorio.obterBlocoPorId(id);
    if (!bloco || bloco.empresaId !== empresaId) {
      throw new NotFoundException('Bloco de contrato não encontrado');
    }
    await this.repositorio.excluirBloco(id);
  }
}
