import { Inject, Injectable } from '@nestjs/common';
import { DISTRIBUICAO_DFE_ESTADO_REPOSITORIO, DistribuicaoDfeEstadoRepositorioPort, EstadoDistribuicaoDfe } from '../portas/distribuicao-dfe-estado-repositorio.port';

@Injectable()
export class ObterStatusDistribuicaoDfeUseCase {
  constructor(@Inject(DISTRIBUICAO_DFE_ESTADO_REPOSITORIO) private readonly estadoRepositorio: DistribuicaoDfeEstadoRepositorioPort) {}

  async executar(empresaId: string): Promise<EstadoDistribuicaoDfe | null> {
    return this.estadoRepositorio.obter(empresaId);
  }
}
