import { Inject, Injectable } from '@nestjs/common';
import { BlocoContrato, CONTRATOS_REPOSITORIO, ContratosRepositorioPort } from '../portas/contratos-repositorio.port';

@Injectable()
export class ListarBlocosContratoUseCase {
  constructor(@Inject(CONTRATOS_REPOSITORIO) private readonly repositorio: ContratosRepositorioPort) {}

  async executar(empresaId: string): Promise<BlocoContrato[]> {
    return this.repositorio.listarBlocosPorEmpresa(empresaId);
  }
}
