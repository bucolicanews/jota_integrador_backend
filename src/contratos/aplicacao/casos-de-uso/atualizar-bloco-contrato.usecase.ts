import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { CONTRATOS_REPOSITORIO, ContratosRepositorioPort, DadosBlocoContrato } from '../portas/contratos-repositorio.port';

@Injectable()
export class AtualizarBlocoContratoUseCase {
  constructor(@Inject(CONTRATOS_REPOSITORIO) private readonly repositorio: ContratosRepositorioPort) {}

  async executar(id: string, empresaId: string, dados: Partial<DadosBlocoContrato>): Promise<void> {
    const bloco = await this.repositorio.obterBlocoPorId(id);
    if (!bloco || bloco.empresaId !== empresaId) {
      throw new NotFoundException('Bloco de contrato não encontrado');
    }
    await this.repositorio.atualizarBloco(id, dados);
  }
}
