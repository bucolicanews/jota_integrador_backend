import { ModoAcessoSerpro, RegimeTributario, StatusEmpresa, TipoEmpresa, TipoPessoaEmpresa } from '../../dominio/empresa';

export interface Empresa {
  id: string;
  contadorId: string;
  tipo: TipoEmpresa;
  /** 'fisica' só é possível quando tipo='interna_contador' -- empresa-cliente é sempre jurídica. */
  tipoPessoa: TipoPessoaEmpresa;
  razaoSocial: string;
  nomeFantasia: string | null;
  /** E-mail de contato dos dados cadastrais -- diferente de `emailLogin` (login do EMPRESARIO_DONO), aqui é só informativo. */
  email: string | null;
  cnpj: string;
  /** Registro no Conselho Regional de Contabilidade -- obrigatório quando tipoPessoa='fisica', senão sempre null. */
  crc: string | null;
  regimeTributario: RegimeTributario | null;
  /** "Simples Híbrido" -- só tem efeito quando regimeTributario='simples_nacional'. Apura CBS/IBS à parte (débito das vendas menos crédito das compras, não-cumulativo, igual lucro presumido) em vez de deixar embutido no DAS único. Usado pelo painel de Apuração Tributária, nunca pelo módulo DAS (DAS continua igual pro resto). */
  apuracaoIbsCbsHibrida: boolean;
  modoAcessoSerpro: ModoAcessoSerpro;
  /** Inscrição municipal do prestador -- obrigatória pra emitir NFS-e (módulo emissao-nfse), null até cadastrada. */
  inscricaoMunicipal: string | null;
  /** Código IBGE do município (7 dígitos) -- usado em infNFSe/@Id e no DPS. */
  codigoMunicipio: string | null;
  cnaePrincipal: string | null;
  /** DPS/infDPS/prest/regTrib/regEspTrib (XSD oficial v1.01) -- default '0' (Nenhum) até a empresa cadastrar algo diferente. Null só antes dessa migration rodar num ambiente antigo. */
  regimeEspecialTributacao: string | null;
  /** DPS/infDPS/prest/regTrib/regApTribSN -- só preenchido quando regimeTributario='simples_nacional' e a empresa ultrapassou sublimite/limite, senão null. */
  regimeApuracaoSimplesNacional: string | null;
  status: StatusEmpresa;
  bloqueado: boolean;
  /** Nome do plano de crédito SERPRO ativo -- só populado em `listarPorContador` (Carteira de Empresas), null nos demais métodos. */
  planoNome: string | null;
  /** E-mail de login do EMPRESARIO_DONO desta empresa (tabela `usuarios`, não `empresas`) -- só populado em `listarPorContador`, null nos demais métodos. Null também se a empresa ainda não tem login criado. */
  emailLogin: string | null;
  /** id do usuário (tabela `usuarios`) por trás de `emailLogin` -- é o id que `PATCH /auth/usuarios/:id/email|senha` espera, nunca o id da empresa. Mesma disponibilidade de `emailLogin`. */
  usuarioLoginId: string | null;
  /** Conta PagBank PRÓPRIA desta empresa -- recebe a parte "seller" de qualquer link de pagamento com split gerado em nome dela. */
  pagbankAccountId: string | null;
  /** Banco (bancos.id) que recebe automaticamente o lançamento quando um link de pagamento confirma. */
  bancoPagbankId: string | null;
  /** Alternativa a bancoPagbankId pra empresa sem o módulo "bancos" liberado -- aponta direto pra uma conta do Plano de Contas (núcleo, sem módulo), mesmo papel de destino do lançamento automático. Mutuamente exclusivo com bancoPagbankId na prática (webhook usa bancoPagbankId se presente, senão este). */
  contaContabilPagbankId: string | null;
  /** Override aditivo sobre planos.modulos (via assinatura ativa) -- só tem efeito pra empresas tipo='cliente'. Editável só pelo admin, ver empresa_tem_modulo (SQL). */
  modulosLiberados: string[];
  /** Endereço cadastral -- usado nas tags EMPRESA_* de contrato/documento societário (ver resolverDadosEmpresaParaTags). Pra tipo='interna_contador' esses campos só existem aqui por completude, nunca usados nas tags (prevalece o endereço de `contadores`, dados cadastrais de verdade do escritório). */
  cep: string | null;
  endereco: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  estado: string | null;
}

export interface DadosNovaEmpresa {
  contadorId: string;
  tipo?: TipoEmpresa; // default 'cliente' (mesmo default da coluna) -- só informado explicitamente ao criar empresa interna de contador/plataforma
  razaoSocial: string;
  nomeFantasia: string | null;
  cnpj: string;
  regimeTributario: RegimeTributario | null;
  modoAcessoSerpro: ModoAcessoSerpro;
}

/**
 * Credenciais de acesso a portais externos (prefeitura, SERPRO, Simples, Sisgat) que a
 * própria empresa/contador usa pra logar manualmente fora da plataforma -- diferente do
 * certificado digital (cofre dedicado, Modo B, nunca mostrado ao usuário), aqui o usuário
 * PRECISA ler a senha de volta em texto claro pra usar no portal de terceiros. Cifradas em
 * repouso (AES-256-GCM, CofreCriptografiaService) -- nunca em texto puro no banco; o
 * envelope cifrado nunca sai da camada de repositório/usecase pro controller/frontend.
 */
export interface CredenciaisEmpresa {
  senhaCertificado: string | null;
  senhaGov: string | null;
  senhaPrefeituraAnanindeua: string | null;
  senhaPrefeituraBelem: string | null;
  senhaSerpro: string | null;
  senhaSimples: string | null;
  senhaSisgatBombeiro: string | null;
}

export interface DadosAtualizacaoEmpresa {
  razaoSocial?: string;
  nomeFantasia?: string | null;
  email?: string | null;
  regimeTributario?: RegimeTributario | null;
  tipoPessoa?: TipoPessoaEmpresa;
  crc?: string | null;
  apuracaoIbsCbsHibrida?: boolean;
  inscricaoMunicipal?: string | null;
  codigoMunicipio?: string | null;
  cnaePrincipal?: string | null;
  regimeEspecialTributacao?: string | null;
  regimeApuracaoSimplesNacional?: string | null;
  cep?: string | null;
  endereco?: string | null;
  numero?: string | null;
  complemento?: string | null;
  bairro?: string | null;
  cidade?: string | null;
  estado?: string | null;
}

export interface EmpresasRepositorioPort {
  criar(dados: DadosNovaEmpresa): Promise<Empresa>;
  buscarPorId(id: string): Promise<Empresa | null>;
  listarPorContador(contadorId: string): Promise<Empresa[]>;
  /** Todas as empresas do sistema, qualquer tipo/contador -- só SUPER_ADMIN (seletor do Header). */
  listarTodas(): Promise<Empresa[]>;
  /** A empresa interna do próprio contador (tipo='interna_contador') -- nunca aparece em listarPorContador. */
  buscarEmpresaInternaDoContador(contadorId: string): Promise<Empresa | null>;
  /** A empresa interna da própria Jota (tipo='interna_plataforma') -- workspace fixo da plataforma. */
  buscarEmpresaInternaDaPlataforma(): Promise<Empresa | null>;
  /** Usado por outros módulos (ex: auth) pra checar posse sem expor o repositório inteiro. */
  pertenceAoContador(empresaId: string, contadorId: string): Promise<boolean>;
  /** Empresas-cliente ativas (não bloqueadas) num dos regimes informados -- usado pelo cron de sincronização de DAS. */
  listarAtivasPorRegime(regimes: RegimeTributario[]): Promise<Empresa[]>;
  /** Empresas-cliente ativas (não bloqueadas) em Modo A (procuração eletrônica) -- usado pelo cron de sincronização de procuração. */
  listarAtivasComProcuracao(): Promise<Empresa[]>;
  atualizar(id: string, dados: DadosAtualizacaoEmpresa): Promise<void>;
  /** Correção pontual de CNPJ já cadastrado errado -- fora de `atualizar()` de propósito (ação sensível, sempre auditada, nunca parte de um PATCH genérico). */
  atualizarCnpj(id: string, cnpj: string): Promise<void>;
  /** Transferir a empresa pra outra carteira (mudar contador_id) -- ação admin-only, sempre auditada, fora de `atualizar()` de propósito. */
  atualizarContadorId(id: string, contadorId: string): Promise<void>;
  /** Override de módulos liberados (aditivo sobre o plano) -- ação admin-only, fora de `atualizar()` de propósito, mesmo padrão de ContadoresRepositorioPort.atualizarModulosLiberados. */
  atualizarModulosLiberados(id: string, modulos: string[]): Promise<void>;
  atualizarModoAcessoSerpro(id: string, modo: ModoAcessoSerpro): Promise<void>;
  marcarBloqueio(id: string, bloqueado: boolean, motivo: string | null, executadoPorId: string): Promise<void>;
  /** Cadastro manual da conta PagBank própria da empresa + banco padrão de conciliação -- mesmo padrão de contadores.pagbankAccountId. */
  atualizarPagbankConta(
    id: string,
    dados: { pagbankAccountId?: string | null; bancoPagbankId?: string | null; contaContabilPagbankId?: string | null },
  ): Promise<void>;
  /** `dadosCifrados` já vem cifrado (envelope base64 do CofreCriptografiaService) -- repositório só grava, nunca cifra/decifra. */
  atualizarCredenciaisCifradas(id: string, dadosCifrados: Partial<CredenciaisEmpresa>): Promise<void>;
  /** Retorna os envelopes cifrados como estão no banco -- decifrar é responsabilidade do usecase, nunca do repositório. */
  obterCredenciaisCifradas(id: string): Promise<CredenciaisEmpresa | null>;
}

export const EMPRESAS_REPOSITORIO = Symbol('EMPRESAS_REPOSITORIO');
