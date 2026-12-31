import { StatusContrato } from '../../dominio/contrato';

export type ModoCabecalhoRodapeModelo = 'estruturado' | 'texto_livre';

export interface ModeloContrato {
  id: string;
  empresaId: string;
  titulo: string;
  conteudoTemplate: string;
  tipoConteudo: 'html' | 'texto';
  /** Signed URL (resolvida pelo usecase, nunca o ref cru) -- null quando o modelo não tem marca d'água configurada. */
  marcaDaguaUrl: string | null;
  cabecalhoModo: ModoCabecalhoRodapeModelo;
  /** Só usado quando cabecalhoModo='estruturado' -- razão social/CNPJ vêm da empresa em tempo de impressão, não daqui. */
  cabecalhoTitulo: string | null;
  /** Só usado quando cabecalhoModo='texto_livre'. */
  cabecalhoTextoLivre: string | null;
  rodapeModo: ModoCabecalhoRodapeModelo;
  /** Só usados quando rodapeModo='estruturado' -- sem fonte própria em `empresas`, por isso livres aqui. */
  rodapeEndereco: string | null;
  rodapeTelefone: string | null;
  /** Só usado quando rodapeModo='texto_livre'. */
  rodapeTextoLivre: string | null;
  criadoEm: string;
  atualizadoEm: string;
}

export interface DadosModeloContrato {
  empresaId: string;
  titulo: string;
  conteudoTemplate: string;
  tipoConteudo: 'html' | 'texto';
  cabecalhoModo?: ModoCabecalhoRodapeModelo;
  cabecalhoTitulo?: string | null;
  cabecalhoTextoLivre?: string | null;
  rodapeModo?: ModoCabecalhoRodapeModelo;
  rodapeEndereco?: string | null;
  rodapeTelefone?: string | null;
  rodapeTextoLivre?: string | null;
}

export interface ContratoTag {
  id: string;
  empresaId: string;
  nomeTag: string;
  descricao: string | null;
}

export interface DadosContratoTag {
  empresaId: string;
  nomeTag: string;
  descricao?: string | null;
}

export interface ConfiguracaoContratos {
  empresaId: string;
  contaPatrimonialReceberId: string | null;
  contaResultadoReceitaId: string | null;
  contaPatrimonialPagarId: string | null; // usado quando esta empresa é a CONTRAPARTE (devedora) de um contrato de outra
  contaResultadoDespesaId: string | null;
  urlBaseAssinatura: string | null;
}

export interface DadosConfiguracaoContratos {
  contaPatrimonialReceberId?: string | null;
  contaResultadoReceitaId?: string | null;
  contaPatrimonialPagarId?: string | null;
  contaResultadoDespesaId?: string | null;
  urlBaseAssinatura?: string | null;
}

export interface ContratoGerado {
  id: string;
  empresaId: string;
  modeloId: string | null;
  clienteId: string | null;
  empresaContraparteId: string | null; // exatamente um de clienteId/empresaContraparteId é preenchido
  titulo: string;
  status: StatusContrato;
  valoresTags: Record<string, string>;
  conteudoRenderizado: string;
  valorTotal: number | null;
  contaReceberId: string | null;
  contaPagarId: string | null; // só preenchido quando empresaContraparteId está preenchido
  tokenAssinatura: string;
  assinaturaNome: string | null;
  assinaturaSelfieRef: string | null;
  assinadoEm: string | null;
  criadoPor: string;
  criadoEm: string;
  atualizadoEm: string;
  /** valorTotal já inclui o preço do plano da empresa vinculada ao cliente -- cobrança única. */
  incluirValorPlano: boolean;
  /** Opt-in: cron de inadimplência avisa e bloqueia a empresa vinculada ao cliente se a cobrança atrasar. */
  cobrancaBloqueioAutomatico: boolean;
  /** Null = nunca avisado (ou já quitado/renegociado desde o último aviso). */
  avisoInadimplenciaEnviadoEm: string | null;
  /** Só preenchido por listarContratosPorEmpresa (join pra listagem) -- demais usecases não setam, fica undefined. */
  clienteNome?: string | null;
  /** Idem, mas pro caso empresaContraparteId (contrato B2B entre empresas do ecossistema). */
  empresaContraparteNome?: string | null;
}

export interface DadosNovoContrato {
  empresaId: string;
  modeloId: string | null;
  clienteId: string | null;
  empresaContraparteId: string | null;
  titulo: string;
  valoresTags: Record<string, string>;
  conteudoRenderizado: string;
  valorTotal: number | null;
  contaReceberId: string | null;
  contaPagarId: string | null;
  criadoPor: string;
  incluirValorPlano: boolean;
  cobrancaBloqueioAutomatico: boolean;
}

export interface DadosAtualizarContrato {
  titulo?: string;
  clienteId?: string | null;
  empresaContraparteId?: string | null;
  valoresTags?: Record<string, string>;
  conteudoRenderizado?: string;
  // Também usados por RegistrarAditivoUseCase quando o aditivo troca valor/parcelamento.
  valorTotal?: number | null;
  contaReceberId?: string | null;
  contaPagarId?: string | null;
  incluirValorPlano?: boolean;
  cobrancaBloqueioAutomatico?: boolean;
  // Só usado por ContratosInadimplenciaCron -- null "reseta" o aviso (ex: cliente quitou e
  // voltou a atrasar depois, precisa poder avisar de novo).
  avisoInadimplenciaEnviadoEm?: string | null;
}

/** Parâmetros de emitir_cobranca_interna (migration 20260912000002) -- gera receber(credora)+pagar(devedora) numa transação só. */
export interface DadosCobrancaInterna {
  empresaCredoraId: string;
  nomeDevedor: string;
  contaPatrimonialCredoraId: string;
  contaResultadoCredoraId: string;
  empresaDevedoraId: string;
  nomeCredor: string;
  contaResultadoDevedoraId: string;
  contaPatrimonialDevedoraId: string;
  descricao: string;
  dataEmissao: string;
  criadoPor: string;
  parcelas: { numeroParcela: number; valorParcela: number; dataVencimento: string }[];
  contratoId: string | null;
}

export interface ContratoAditivo {
  id: string;
  contratoId: string;
  descricao: string;
  valorTotalNovo: number | null;
  numeroParcelasNovo: number | null;
  contaReceberAnteriorId: string | null;
  contaReceberNovaId: string | null;
  criadoPor: string;
  criadoEm: string;
}

export interface DadosNovoAditivo {
  contratoId: string;
  descricao: string;
  valorTotalNovo: number | null;
  numeroParcelasNovo: number | null;
  contaReceberAnteriorId: string | null;
  contaReceberNovaId: string | null;
  criadoPor: string;
}

export interface FiltroContratos {
  status?: StatusContrato;
}

/** Cláusula reutilizável pra composição de modelo de contrato -- mesmo conceito de
 * BlocoSocietario (documentos-societarios), tabela própria (blocos_contrato), sem FK
 * de ninguém apontando pra aqui (delete real permitido). */
export interface BlocoContrato {
  id: string;
  empresaId: string;
  titulo: string;
  conteudo: string;
  tipoBloco: string | null;
  criadoEm: string;
}

export interface DadosBlocoContrato {
  empresaId: string;
  titulo: string;
  conteudo: string;
  tipoBloco?: string | null;
}

export interface ContratosRepositorioPort {
  criarModelo(dados: DadosModeloContrato): Promise<ModeloContrato>;
  listarModelosPorEmpresa(empresaId: string): Promise<ModeloContrato[]>;
  obterModeloPorId(id: string): Promise<ModeloContrato | null>;
  atualizarModelo(id: string, dados: Partial<DadosModeloContrato>): Promise<void>;
  /** Fora de `atualizarModelo` de propósito -- ref de storage nunca é um campo "igual aos outros" (mesmo padrão de UsuariosRepositorioPort.atualizarAvatarRef). */
  atualizarMarcaDaguaRef(id: string, ref: string | null): Promise<void>;
  excluirModelo(id: string): Promise<void>;

  criarBloco(dados: DadosBlocoContrato): Promise<BlocoContrato>;
  listarBlocosPorEmpresa(empresaId: string): Promise<BlocoContrato[]>;
  obterBlocoPorId(id: string): Promise<BlocoContrato | null>;
  atualizarBloco(id: string, dados: Partial<DadosBlocoContrato>): Promise<void>;
  excluirBloco(id: string): Promise<void>;

  criarTag(dados: DadosContratoTag): Promise<ContratoTag>;
  listarTagsPorEmpresa(empresaId: string): Promise<ContratoTag[]>;
  excluirTag(id: string): Promise<void>;

  obterConfiguracao(empresaId: string): Promise<ConfiguracaoContratos | null>;
  salvarConfiguracao(empresaId: string, dados: DadosConfiguracaoContratos): Promise<ConfiguracaoContratos>;

  criarContrato(dados: DadosNovoContrato): Promise<ContratoGerado>;
  listarContratosPorEmpresa(empresaId: string, filtro?: FiltroContratos): Promise<ContratoGerado[]>;
  /** Cross-empresa, só pra ContratosInadimplenciaCron -- nunca exposto via controller (contratos de qualquer empresa, não só uma). */
  listarComBloqueioAutomaticoAtivo(): Promise<ContratoGerado[]>;
  obterContratoPorId(id: string): Promise<ContratoGerado | null>;
  obterContratoPorToken(token: string): Promise<ContratoGerado | null>;
  atualizarContrato(id: string, dados: DadosAtualizarContrato): Promise<void>;
  excluirContrato(id: string): Promise<void>;
  marcarStatus(id: string, status: StatusContrato): Promise<void>;
  /** `assinaturaSelfieRef` é null na assinatura simples (sem selfie) -- ver AssinarContratoPublicoUseCase. */
  registrarAssinatura(id: string, dados: { assinaturaNome: string; assinaturaSelfieRef: string | null }): Promise<void>;

  criarAditivo(dados: DadosNovoAditivo): Promise<ContratoAditivo>;
  listarAditivosPorContrato(contratoId: string): Promise<ContratoAditivo[]>;

  /** Financeiro cross-tenant: cria os dois lados (receber+pagar) numa transação só. Ver emitir_cobranca_interna. */
  emitirCobrancaInterna(dados: DadosCobrancaInterna): Promise<{ contaReceberId: string; contaPagarId: string }>;
  /** Cancela os dois lados de uma cobrança interna já emitida (busca o vínculo pelo contrato). */
  estornarCobrancaInternaDoContrato(contratoId: string, motivo: string, executadoPor: string): Promise<void>;
}

export const CONTRATOS_REPOSITORIO = Symbol('CONTRATOS_REPOSITORIO');
