import { Inject, Injectable } from '@nestjs/common';
import { SerieNumeracao } from '../../dominio/serie-numeracao';
import { SERIES_NUMERACAO_REPOSITORIO, SeriesNumeracaoRepositorioPort } from '../portas/series-numeracao-repositorio.port';

@Injectable()
export class ListarSeriesUseCase {
  constructor(
    @Inject(SERIES_NUMERACAO_REPOSITORIO) private readonly repositorio: SeriesNumeracaoRepositorioPort,
  ) {}

  async executar(empresaId: string): Promise<SerieNumeracao[]> {
    return this.repositorio.listarPorEmpresa(empresaId);
  }
}
