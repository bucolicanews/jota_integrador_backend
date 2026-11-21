import { ErroTransmissaoDps } from './resultado-transmissao-dps';

export type SituacaoNotaFiscalEmitida = 'emitida' | 'falha_transmissao' | 'cancelada' | 'substituida';

/** Lado EMISSÃO -- nasce de um DPS nosso. Inverso de `notas-servico/dominio/nota-servico.ts` (NFS-e de terceiro ingerida). */
export interface NotaFiscalEmitida {
  id: string;
  empresaId: string;
  serie: string;
  numeroDps: number;
  idDps: string;
  chaveAcesso: string | null;
  numeroNfse: string | null;
  situacao: SituacaoNotaFiscalEmitida;
  xmlDpsAssinadoRef: string;
  xmlNfseRef: string | null;
  errosTransmissao: ErroTransmissaoDps[] | null;
  tomadorCnpj: string | null;
  tomadorCpf: string | null;
  tomadorNome: string | null;
  codigoTributacaoNacional: string;
  valorServico: number;
  valorIss: number;
  nfseSubstitutaId: string | null;
  criadoEm: string;
}

export interface DadosNovaNotaFiscalEmitida {
  empresaId: string;
  serie: string;
  numeroDps: number;
  idDps: string;
  chaveAcesso: string | null;
  numeroNfse: string | null;
  situacao: SituacaoNotaFiscalEmitida;
  xmlDpsAssinadoRef: string;
  xmlNfseRef: string | null;
  errosTransmissao: ErroTransmissaoDps[] | null;
  tomadorCnpj: string | null;
  tomadorCpf: string | null;
  tomadorNome: string | null;
  codigoTributacaoNacional: string;
  valorServico: number;
  valorIss: number;
}
