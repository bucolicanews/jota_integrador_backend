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

/** Preenchido pelo ConfirmarImportacaoLoteNfseUseCase -- empresa emitiu a NFS-e fora do sistema (prefeitura ou Portal Nacional) antes de transmitir por aqui, o XML já definitivo é importado em lote e vinculado ao rascunho existente. */
export interface DadosConciliacaoExterna {
  chaveAcesso: string;
  numeroNfse: string;
  xmlNfseRef: string;
}

export interface ConfiguracaoLancamentosNfse {
  empresaId: string;
  contaAtivoId: string;
  contaReceitaId: string;
  /** Opcional -- se preenchida, GerarLancamentoNfseEmitidaService pode lançar direto aqui (Débito Caixa/Banco, Crédito receita) quando o contador marcar a nota como recebida à vista, em vez de criar Contas a Receber. */
  contaCaixaId: string | null;
}

export interface DadosSalvarConfiguracaoLancamentosNfse {
  empresaId: string;
  contaAtivoId: string;
  contaReceitaId: string;
  contaCaixaId: string | null;
  atualizadoPor: string;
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
  /** Chamado só pelo ConfirmarImportacaoLoteNfseUseCase, sobre uma nota em 'rascunho'/'falha_transmissao' -- seta situacao='conciliada_externamente'. */
  registrarConciliacaoExterna(id: string, dados: DadosConciliacaoExterna): Promise<NotaFiscalEmitida>;
  /** Chamado só pelo ExcluirConciliacaoNfseUseCase, sobre uma nota 'conciliada_externamente' -- desfaz a conciliação (volta pra 'rascunho', limpa chave/número/xml e situacao_lancamento) pra poder reimportar. Nunca mexe no lançamento/conta a receber -- isso é responsabilidade do usecase, chamado antes. */
  reverterConciliacaoExterna(id: string): Promise<void>;
  /** Chamado por GerarLancamentoNfseEmitidaService (via gatilho automático ou EfetuarLancamentoNfseUseCase) depois que a conta a receber + lançamento já existem. */
  marcarLancamentoEfetuado(id: string): Promise<void>;
  buscarConfiguracaoLancamentos(empresaId: string): Promise<ConfiguracaoLancamentosNfse | null>;
  salvarConfiguracaoLancamentos(dados: DadosSalvarConfiguracaoLancamentosNfse): Promise<void>;
}

export const NOTAS_FISCAIS_EMITIDAS_REPOSITORIO = Symbol('NOTAS_FISCAIS_EMITIDAS_REPOSITORIO');
