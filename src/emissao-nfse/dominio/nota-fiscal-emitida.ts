import { ErroTransmissaoDps } from './resultado-transmissao-dps';

/**
 * 'rascunho' = DPS montado/assinado, NUNCA tentou transmitir ao ADN (decisão do usuário:
 * emitir sempre cria o rascunho primeiro, transmitir é sempre uma ação manual separada,
 * mesmo com credenciamento ativo). 'falha_transmissao' = tentou transmitir e o ADN
 * rejeitou -- ambos entram no relatório de apoio ao preenchimento manual no Portal
 * Nacional. 'conciliada_externamente' = o cliente emitiu direto no portal antes do botão
 * "Transmitir" ser usado aqui; XML importado e conciliado (ver módulo de conciliação).
 */
export type SituacaoNotaFiscalEmitida =
  | 'rascunho'
  | 'emitida'
  | 'falha_transmissao'
  | 'cancelada'
  | 'substituida'
  | 'conciliada_externamente';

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
  /** Presente quando o tomador foi escolhido do cadastro de Clientes (não digitado à mão) -- os campos abaixo são SNAPSHOT do cliente nesse momento, nunca referência viva (endereço do cliente pode mudar depois, a nota continua refletindo o que valia na emissão). */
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
  nfseSubstitutaId: string | null;
  /** Preenchido na criação do rascunho quando esta nota SUBSTITUI outra -- consultado pelo TransmitirNfseUseCase pra marcar a antiga como 'substituida' só quando ESTA transmitir com sucesso (o ADN só substitui de fato nesse momento, nunca na criação do rascunho). */
  substituiNfseEmitidaId: string | null;
  /** 'com_lancamento' quando GerarLancamentoNfseEmitidaService já criou a conta a receber + lançamento em partida dobrada pra essa nota (automático ao emitir/conciliar, ou via botão manual "Efetuar lançamento" quando a configuração de contas não existia ainda). */
  situacaoLancamento: 'sem_lancamento' | 'com_lancamento';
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
  substituiNfseEmitidaId: string | null;
}
