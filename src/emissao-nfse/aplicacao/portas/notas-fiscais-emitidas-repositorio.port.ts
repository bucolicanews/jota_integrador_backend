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

/** Campos re-editáveis de um rascunho (EditarRascunhoNfseUseCase) -- serie/numeroDps/idDps nunca mudam (numeração já reservada), só o conteúdo declarado na DPS. */
export interface DadosEdicaoRascunho {
  idDps: string;
  xmlDpsAssinadoRef: string;
  tomadorCnpj: string | null;
  tomadorCpf: string | null;
  tomadorNome: string | null;
  tomadorClienteId: string | null;
  tomadorEmail: string | null;
  tomadorCep: string | null;
  tomadorEndereco: string | null;
  tomadorNumero: string | null;
  tomadorComplemento: string | null;
  tomadorBairro: string | null;
  tomadorCidade: string | null;
  tomadorEstado: string | null;
  codigoTributacaoNacional: string;
  dataCompetencia: string;
  valorServico: number;
  valorIss: number;
}

export interface NotasFiscaisEmitidasRepositorioPort {
  criar(dados: DadosNovaNotaFiscalEmitida): Promise<NotaFiscalEmitida>;
  buscarPorId(id: string, empresaId: string): Promise<NotaFiscalEmitida | null>;
  listarPorEmpresa(empresaId: string): Promise<NotaFiscalEmitida[]>;
  /** Chamado só pelo TransmitirNfseUseCase, sobre uma nota em 'rascunho'/'falha_transmissao' -- reexecutável (retry). */
  registrarResultadoTransmissao(id: string, dados: DadosResultadoTransmissao): Promise<NotaFiscalEmitida>;
  /** Chamado só pelo EditarRascunhoNfseUseCase -- sempre volta pra situacao='rascunho' e limpa errosTransmissao (o conteúdo mudou, a falha anterior não se aplica mais). */
  atualizarRascunho(id: string, dados: DadosEdicaoRascunho): Promise<NotaFiscalEmitida>;
  marcarCanceladaOuSubstituida(id: string, situacao: 'cancelada' | 'substituida', nfseSubstitutaId: string | null): Promise<void>;
}

export const NOTAS_FISCAIS_EMITIDAS_REPOSITORIO = Symbol('NOTAS_FISCAIS_EMITIDAS_REPOSITORIO');
