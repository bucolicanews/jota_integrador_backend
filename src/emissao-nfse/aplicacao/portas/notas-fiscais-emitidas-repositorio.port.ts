import { DadosNovaNotaFiscalEmitida, NotaFiscalEmitida } from '../../dominio/nota-fiscal-emitida';

export interface NotasFiscaisEmitidasRepositorioPort {
  criar(dados: DadosNovaNotaFiscalEmitida): Promise<NotaFiscalEmitida>;
  buscarPorId(id: string, empresaId: string): Promise<NotaFiscalEmitida | null>;
  listarPorEmpresa(empresaId: string): Promise<NotaFiscalEmitida[]>;
  marcarCanceladaOuSubstituida(id: string, situacao: 'cancelada' | 'substituida', nfseSubstitutaId: string | null): Promise<void>;
}

export const NOTAS_FISCAIS_EMITIDAS_REPOSITORIO = Symbol('NOTAS_FISCAIS_EMITIDAS_REPOSITORIO');
