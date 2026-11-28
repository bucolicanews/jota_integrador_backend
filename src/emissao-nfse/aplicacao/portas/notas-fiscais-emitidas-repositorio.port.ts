import { DadosNovaNotaFiscalEmitida, NotaFiscalEmitida } from '../../dominio/nota-fiscal-emitida';
import { ErroTransmissaoDps } from '../../dominio/resultado-transmissao-dps';

/** Resultado de uma tentativa de transmissão (TransmitirNfseUseCase) -- sucesso popula chave/número/xml, falha popula erros. Nunca os dois ao mesmo tempo. */
export interface DadosResultadoTransmissao {
  situacao: 'emitida' | 'falha_transmissao';
  chaveAcesso: string | null;
  numeroNfse: string | null;
  xmlNfseRef: string | null;
  errosTransmissao: ErroTransmissaoDps[] | null;
}

export interface NotasFiscaisEmitidasRepositorioPort {
  criar(dados: DadosNovaNotaFiscalEmitida): Promise<NotaFiscalEmitida>;
  buscarPorId(id: string, empresaId: string): Promise<NotaFiscalEmitida | null>;
  listarPorEmpresa(empresaId: string): Promise<NotaFiscalEmitida[]>;
  /** Chamado só pelo TransmitirNfseUseCase, sobre uma nota em 'rascunho'/'falha_transmissao' -- reexecutável (retry). */
  registrarResultadoTransmissao(id: string, dados: DadosResultadoTransmissao): Promise<NotaFiscalEmitida>;
  marcarCanceladaOuSubstituida(id: string, situacao: 'cancelada' | 'substituida', nfseSubstitutaId: string | null): Promise<void>;
}

export const NOTAS_FISCAIS_EMITIDAS_REPOSITORIO = Symbol('NOTAS_FISCAIS_EMITIDAS_REPOSITORIO');
