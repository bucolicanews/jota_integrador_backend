import { DadosNovaSerie, SerieNumeracao } from '../../dominio/serie-numeracao';

export interface SeriesNumeracaoRepositorioPort {
  criar(dados: DadosNovaSerie): Promise<SerieNumeracao>;
  listarPorEmpresa(empresaId: string): Promise<SerieNumeracao[]>;
  /** Reserva gapless (RPC obter_proximo_numero_rps, lock de linha) -- retorna o número a usar nesta emissão. */
  obterProximoNumero(empresaId: string, serie: string): Promise<number>;
}

export const SERIES_NUMERACAO_REPOSITORIO = Symbol('SERIES_NUMERACAO_REPOSITORIO');
