import { Inject, Injectable } from '@nestjs/common';
import { DadosNovaSerie, SerieNumeracao } from '../../dominio/serie-numeracao';
import { SERIES_NUMERACAO_REPOSITORIO, SeriesNumeracaoRepositorioPort } from '../portas/series-numeracao-repositorio.port';

@Injectable()
export class CriarSerieUseCase {
  constructor(
    @Inject(SERIES_NUMERACAO_REPOSITORIO) private readonly repositorio: SeriesNumeracaoRepositorioPort,
  ) {}

  async executar(dados: DadosNovaSerie): Promise<SerieNumeracao> {
    return this.repositorio.criar(dados);
  }
}
