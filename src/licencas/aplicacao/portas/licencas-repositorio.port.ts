export type FrequenciaLicenca = 'mensal' | 'bimestral' | 'trimestral' | 'semestral' | 'anual' | 'personalizada';

export interface Licenca {
  id: string;
  empresaId: string;
  nome: string;
  descricao: string | null;
  frequencia: FrequenciaLicenca;
  intervaloDias: number | null;
  proximoVencimento: string;
  diasAntecedenciaAlerta: number;
  quadroId: string;
  colunaInicialId: string;
  ativo: boolean;
  criadoPor: string;
  criadoEm: string;
}

export interface DadosNovaLicenca {
  empresaId: string;
  nome: string;
  descricao: string | null;
  frequencia: FrequenciaLicenca;
  intervaloDias: number | null;
  proximoVencimento: string;
  diasAntecedenciaAlerta: number;
  quadroId: string;
  colunaInicialId: string;
  criadoPor: string;
}

export interface DadosAtualizarLicenca {
  nome?: string;
  descricao?: string | null;
  frequencia?: FrequenciaLicenca;
  intervaloDias?: number | null;
  diasAntecedenciaAlerta?: number;
  quadroId?: string;
  colunaInicialId?: string;
}

export interface GeracaoLicenca {
  id: string;
  licencaId: string;
  tarefaId: string;
  vencimentoReferente: string;
  geradoEm: string;
}

/** Licença ativa pronta pro cron processar -- junta tudo que `LicencasRecorrenciaCron` precisa sem N+1 (empresa, pra decidir alerta do contador). */
export interface LicencaParaProcessar extends Licenca {
  empresaTipo: 'cliente' | 'interna_contador' | 'interna_plataforma';
  empresaContadorId: string;
}

export interface LicencasRepositorioPort {
  criar(dados: DadosNovaLicenca): Promise<Licenca>;
  listarPorEmpresa(empresaId: string): Promise<Licenca[]>;
  obterPorId(id: string): Promise<Licenca | null>;
  atualizar(id: string, dados: DadosAtualizarLicenca): Promise<void>;
  /** Soft-delete -- nunca apaga de verdade, mantém histórico de gerações íntegro. */
  desativar(id: string): Promise<void>;
  /** Todas as licenças ativas -- o cron decide linha a linha se já entrou na janela de antecedência (dias_antecedencia_alerta varia por licença). */
  listarParaProcessar(): Promise<LicencaParaProcessar[]>;
  avancarVencimento(id: string, novoVencimento: string): Promise<void>;

  /** Idempotência: já existe geração pra esse vencimento? Usado pelo cron antes de criar a Tarefa do ciclo. */
  obterGeracao(licencaId: string, vencimentoReferente: string): Promise<GeracaoLicenca | null>;
  registrarGeracao(licencaId: string, tarefaId: string, vencimentoReferente: string): Promise<void>;
  listarGeracoes(licencaId: string): Promise<GeracaoLicenca[]>;

  /** Idempotência do alerta -- separada da geração (ver comment on table licencas_alertas_enviados). */
  jaAlertou(licencaId: string, vencimentoReferente: string): Promise<boolean>;
  registrarAlertaEnviado(licencaId: string, vencimentoReferente: string): Promise<void>;
}

export const LICENCAS_REPOSITORIO = Symbol('LICENCAS_REPOSITORIO');
