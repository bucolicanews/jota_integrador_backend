import { PrecoServico } from '../../dominio/preco-servico';

export interface PrecosServicosRepositorioPort {
  buscarPorCodigo(servicoCodigo: string): Promise<PrecoServico | null>;
  definirPreco(servicoCodigo: string, quantidadeCreditos: number, atualizadoPor: string): Promise<PrecoServico>;
}

export const PRECOS_SERVICOS_REPOSITORIO = Symbol('PRECOS_SERVICOS_REPOSITORIO');
