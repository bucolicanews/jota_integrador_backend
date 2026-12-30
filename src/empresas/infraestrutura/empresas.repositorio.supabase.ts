import { BadRequestException, ConflictException, Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import { ModoAcessoSerpro, RegimeTributario, StatusEmpresa, TipoEmpresa, TipoPessoaEmpresa } from '../dominio/empresa';
import {
  CredenciaisEmpresa,
  DadosAtualizacaoEmpresa,
  DadosNovaEmpresa,
  Empresa,
  EmpresasRepositorioPort,
} from '../aplicacao/portas/empresas-repositorio.port';

// Nunca entra em COLUNAS_SELECT -- o envelope cifrado (mesmo cifrado) não deve viajar
// junto de toda consulta genérica de empresa, só quando explicitamente pedido via
// obterCredenciaisCifradas().
const COLUNAS_CREDENCIAIS =
  'senha_certificado_cifrada, senha_gov_cifrada, senha_prefeitura_ananindeua_cifrada, senha_prefeitura_belem_cifrada, senha_serpro_cifrada, senha_simples_cifrada, senha_sisgat_bombeiro_cifrada';

interface LinhaCredenciaisCifradas {
  senha_certificado_cifrada: string | null;
  senha_gov_cifrada: string | null;
  senha_prefeitura_ananindeua_cifrada: string | null;
  senha_prefeitura_belem_cifrada: string | null;
  senha_serpro_cifrada: string | null;
  senha_simples_cifrada: string | null;
  senha_sisgat_bombeiro_cifrada: string | null;
}

interface LinhaEmpresa {
  id: string;
  contador_id: string;
  tipo: TipoEmpresa;
  tipo_pessoa: TipoPessoaEmpresa;
  razao_social: string;
  nome_fantasia: string | null;
  email: string | null;
  cnpj: string;
  crc: string | null;
  regime_tributario: RegimeTributario | null;
  apuracao_ibs_cbs_hibrida: boolean;
  modo_acesso_serpro: ModoAcessoSerpro;
  inscricao_municipal: string | null;
  codigo_municipio: string | null;
  cnae_principal: string | null;
  regime_especial_tributacao: string | null;
  regime_apuracao_simples_nacional: string | null;
  status: StatusEmpresa;
  bloqueado: boolean;
  pagbank_account_id: string | null;
  banco_pagbank_id: string | null;
  conta_contabil_pagbank_id: string | null;
  modulos_liberados: string[];
  cep: string | null;
  endereco: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  estado: string | null;
}

const COLUNAS_SELECT =
  'id, contador_id, tipo, tipo_pessoa, razao_social, nome_fantasia, email, cnpj, crc, regime_tributario, apuracao_ibs_cbs_hibrida, modo_acesso_serpro, inscricao_municipal, codigo_municipio, cnae_principal, regime_especial_tributacao, regime_apuracao_simples_nacional, status, bloqueado, pagbank_account_id, banco_pagbank_id, conta_contabil_pagbank_id, modulos_liberados, cep, endereco, numero, complemento, bairro, cidade, estado';

@Injectable()
export class EmpresasRepositorioSupabase implements EmpresasRepositorioPort {
  constructor(private readonly supabase: SupabaseService) {}

  async criar(dados: DadosNovaEmpresa): Promise<Empresa> {
    // Nunca `.insert({...body})` -- lista explícita de campos (regra de mass assignment).
    const { data, error } = await this.supabase.admin
      .from('empresas')
      .insert({
        contador_id: dados.contadorId,
        tipo: dados.tipo ?? 'cliente',
        razao_social: dados.razaoSocial,
        nome_fantasia: dados.nomeFantasia,
        cnpj: dados.cnpj,
        regime_tributario: dados.regimeTributario,
        modo_acesso_serpro: dados.modoAcessoSerpro,
      })
      .select(COLUNAS_SELECT)
      .single();

    if (error || !data) {
      // 23505 = violação do unique index em empresas.cnpj -- conflito de negócio (409),
      // não bug nosso (500), mesma exceção já usada em atualizarCnpj.
      if (error?.code === '23505') {
        throw new ConflictException('CNPJ já cadastrado em outra empresa');
      }
      throw new InternalServerErrorException(`Falha ao criar empresa: ${error?.message}`);
    }

    return this.mapear(data as LinhaEmpresa);
  }

  async buscarPorId(id: string): Promise<Empresa | null> {
    const { data, error } = await this.supabase.admin
      .from('empresas')
      .select(COLUNAS_SELECT)
      .eq('id', id)
      .maybeSingle();

    if (error) {
      throw new InternalServerErrorException(`Falha ao buscar empresa: ${error.message}`);
    }
    return data ? this.mapear(data as LinhaEmpresa) : null;
  }

  async listarPorContador(contadorId: string): Promise<Empresa[]> {
    // Só empresas-cliente de verdade -- a empresa interna do próprio contador nunca aparece
    // misturada na carteira (ela não é um cliente, é a contabilidade do próprio contador).
    // cnpj 'RETIRADA-%' marca empresa retirada manualmente (hard delete bloqueado por FK de
    // auditoria imutável) -- nunca deve reaparecer em nenhuma lista/seletor.
    const { data, error } = await this.supabase.admin
      .from('empresas')
      .select(COLUNAS_SELECT)
      .eq('contador_id', contadorId)
      .eq('tipo', 'cliente')
      .not('cnpj', 'like', 'RETIRADA-%')
      .order('razao_social', { ascending: true });

    if (error) {
      throw new InternalServerErrorException(`Falha ao listar empresas: ${error.message}`);
    }

    const empresas = (data as LinhaEmpresa[]).map((linha) => this.mapear(linha));
    return this.anexarEmailLogin(await this.anexarPlanoAtivo(empresas));
  }

  /**
   * Sem filtro de tipo/contador -- inclui cliente, interna_contador e interna_plataforma de
   * todos os contadores (seletor de empresa do admin no Header, e a tela "Empresas (todas)",
   * que filtra só tipo='cliente' por conta própria). Mesmo enriquecimento de
   * listarPorContador (emailLogin/planoNome) -- a tela de admin usa as duas colunas.
   */
  async listarTodas(): Promise<Empresa[]> {
    const { data, error } = await this.supabase.admin
      .from('empresas')
      .select(COLUNAS_SELECT)
      .not('cnpj', 'like', 'RETIRADA-%')
      .order('razao_social', { ascending: true });

    if (error) {
      throw new InternalServerErrorException(`Falha ao listar todas as empresas: ${error.message}`);
    }

    const empresas = (data as LinhaEmpresa[]).map((linha) => this.mapear(linha));
    return this.anexarEmailLogin(await this.anexarPlanoAtivo(empresas));
  }

  /** Carteira de Empresas mostra o e-mail de login do EMPRESARIO_DONO -- 1 query em lote, não N+1. */
  private async anexarEmailLogin(empresas: Empresa[]): Promise<Empresa[]> {
    if (empresas.length === 0) return empresas;

    const { data, error } = await this.supabase.admin
      .from('usuarios')
      .select('id, empresa_id, email, papeis!inner(nome)')
      .eq('papeis.nome', 'EMPRESARIO_DONO')
      .in(
        'empresa_id',
        empresas.map((e) => e.id),
      );

    if (error) {
      throw new InternalServerErrorException(`Falha ao buscar login das empresas: ${error.message}`);
    }

    const loginPorEmpresa = new Map<string, { id: string; email: string }>(
      (data as Array<{ id: string; empresa_id: string; email: string }>).map((linha) => [
        linha.empresa_id,
        { id: linha.id, email: linha.email },
      ]),
    );

    return empresas.map((empresa) => ({
      ...empresa,
      emailLogin: loginPorEmpresa.get(empresa.id)?.email ?? null,
      usuarioLoginId: loginPorEmpresa.get(empresa.id)?.id ?? null,
    }));
  }

  /** Carteira de Empresas mostra o plano de crédito ativo de cada empresa -- 1 query em lote, não N+1. */
  private async anexarPlanoAtivo(empresas: Empresa[]): Promise<Empresa[]> {
    if (empresas.length === 0) return empresas;

    const { data, error } = await this.supabase.admin
      .from('assinaturas')
      .select('empresa_id, planos(nome)')
      .eq('status', 'ativa')
      .in(
        'empresa_id',
        empresas.map((e) => e.id),
      );

    if (error) {
      throw new InternalServerErrorException(`Falha ao buscar plano das empresas: ${error.message}`);
    }

    const nomePorEmpresa = new Map<string, string | null>(
      (data as Array<{ empresa_id: string; planos: { nome: string }[] | { nome: string } | null }>).map((linha) => {
        const plano = Array.isArray(linha.planos) ? linha.planos[0] : linha.planos;
        return [linha.empresa_id, plano?.nome ?? null];
      }),
    );

    return empresas.map((empresa) => ({ ...empresa, planoNome: nomePorEmpresa.get(empresa.id) ?? null }));
  }

  async buscarEmpresaInternaDoContador(contadorId: string): Promise<Empresa | null> {
    const { data, error } = await this.supabase.admin
      .from('empresas')
      .select(COLUNAS_SELECT)
      .eq('contador_id', contadorId)
      .eq('tipo', 'interna_contador')
      .maybeSingle();

    if (error) {
      throw new InternalServerErrorException(`Falha ao buscar empresa interna do contador: ${error.message}`);
    }
    return data ? this.mapear(data as LinhaEmpresa) : null;
  }

  async buscarEmpresaInternaDaPlataforma(): Promise<Empresa | null> {
    const { data, error } = await this.supabase.admin
      .from('empresas')
      .select(COLUNAS_SELECT)
      .eq('tipo', 'interna_plataforma')
      .maybeSingle();

    if (error) {
      throw new InternalServerErrorException(`Falha ao buscar empresa interna da plataforma: ${error.message}`);
    }
    return data ? this.mapear(data as LinhaEmpresa) : null;
  }

  async listarAtivasPorRegime(regimes: RegimeTributario[]): Promise<Empresa[]> {
    const { data, error } = await this.supabase.admin
      .from('empresas')
      .select(COLUNAS_SELECT)
      .eq('tipo', 'cliente')
      .eq('status', 'ativo')
      .eq('bloqueado', false)
      .in('regime_tributario', regimes);

    if (error) {
      throw new InternalServerErrorException(`Falha ao listar empresas por regime tributário: ${error.message}`);
    }
    return (data as LinhaEmpresa[]).map((linha) => this.mapear(linha));
  }

  async listarAtivasComProcuracao(): Promise<Empresa[]> {
    const { data, error } = await this.supabase.admin
      .from('empresas')
      .select(COLUNAS_SELECT)
      .eq('tipo', 'cliente')
      .eq('status', 'ativo')
      .eq('bloqueado', false)
      .eq('modo_acesso_serpro', 'procuracao');

    if (error) {
      throw new InternalServerErrorException(`Falha ao listar empresas com procuração: ${error.message}`);
    }
    return (data as LinhaEmpresa[]).map((linha) => this.mapear(linha));
  }

  async pertenceAoContador(empresaId: string, contadorId: string): Promise<boolean> {
    const { data, error } = await this.supabase.admin
      .from('empresas')
      .select('id')
      .eq('id', empresaId)
      .eq('contador_id', contadorId)
      .maybeSingle();

    if (error) {
      throw new InternalServerErrorException(`Falha ao checar posse da empresa: ${error.message}`);
    }
    return data !== null;
  }

  async atualizar(id: string, dados: DadosAtualizacaoEmpresa): Promise<void> {
    // Whitelist explícita -- mesmo se `dados` viesse maior por engano, só estes campos
    // são enviados ao banco (nunca contador_id/bloqueado/modo_acesso_serpro por aqui).
    const campos: Record<string, unknown> = {};
    if (dados.razaoSocial !== undefined) campos.razao_social = dados.razaoSocial;
    if (dados.nomeFantasia !== undefined) campos.nome_fantasia = dados.nomeFantasia;
    if (dados.email !== undefined) campos.email = dados.email;
    if (dados.regimeTributario !== undefined) campos.regime_tributario = dados.regimeTributario;
    if (dados.tipoPessoa !== undefined) campos.tipo_pessoa = dados.tipoPessoa;
    if (dados.crc !== undefined) campos.crc = dados.crc;
    if (dados.apuracaoIbsCbsHibrida !== undefined) campos.apuracao_ibs_cbs_hibrida = dados.apuracaoIbsCbsHibrida;
    if (dados.inscricaoMunicipal !== undefined) campos.inscricao_municipal = dados.inscricaoMunicipal;
    if (dados.codigoMunicipio !== undefined) campos.codigo_municipio = dados.codigoMunicipio;
    if (dados.cnaePrincipal !== undefined) campos.cnae_principal = dados.cnaePrincipal;
    if (dados.regimeEspecialTributacao !== undefined) campos.regime_especial_tributacao = dados.regimeEspecialTributacao;
    if (dados.regimeApuracaoSimplesNacional !== undefined) campos.regime_apuracao_simples_nacional = dados.regimeApuracaoSimplesNacional;
    if (dados.cep !== undefined) campos.cep = dados.cep;
    if (dados.endereco !== undefined) campos.endereco = dados.endereco;
    if (dados.numero !== undefined) campos.numero = dados.numero;
    if (dados.complemento !== undefined) campos.complemento = dados.complemento;
    if (dados.bairro !== undefined) campos.bairro = dados.bairro;
    if (dados.cidade !== undefined) campos.cidade = dados.cidade;
    if (dados.estado !== undefined) campos.estado = dados.estado;

    const { error } = await this.supabase.admin.from('empresas').update(campos).eq('id', id);

    if (error) {
      throw new InternalServerErrorException(`Falha ao atualizar empresa: ${error.message}`);
    }
  }

  async atualizarCnpj(id: string, cnpj: string): Promise<void> {
    const { error } = await this.supabase.admin.from('empresas').update({ cnpj }).eq('id', id);

    if (error) {
      // 23505 = violação do unique index em empresas.cnpj -- conflito de negócio (409),
      // não bug nosso (500), por isso a exceção diferente aqui.
      if (error.code === '23505') {
        throw new ConflictException('CNPJ já cadastrado em outra empresa');
      }
      throw new InternalServerErrorException(`Falha ao corrigir CNPJ: ${error.message}`);
    }
  }

  async atualizarContadorId(id: string, contadorId: string): Promise<void> {
    const { error } = await this.supabase.admin.from('empresas').update({ contador_id: contadorId }).eq('id', id);

    if (error) {
      // 23503 = violação da FK empresas.contador_id -> contadores.id (contador inexistente).
      if (error.code === '23503') {
        throw new BadRequestException('Contador informado não existe');
      }
      throw new InternalServerErrorException(`Falha ao transferir carteira: ${error.message}`);
    }
  }

  async atualizarModulosLiberados(id: string, modulos: string[]): Promise<void> {
    const { error } = await this.supabase.admin.from('empresas').update({ modulos_liberados: modulos }).eq('id', id);

    if (error) {
      throw new InternalServerErrorException(`Falha ao atualizar módulos liberados da empresa: ${error.message}`);
    }
  }

  async atualizarModoAcessoSerpro(id: string, modo: ModoAcessoSerpro): Promise<void> {
    const { error } = await this.supabase.admin
      .from('empresas')
      .update({ modo_acesso_serpro: modo })
      .eq('id', id);

    if (error) {
      throw new InternalServerErrorException(`Falha ao atualizar modo de acesso SERPRO: ${error.message}`);
    }
  }

  async marcarBloqueio(
    id: string,
    bloqueado: boolean,
    motivo: string | null,
    executadoPorId: string,
  ): Promise<void> {
    const { error } = await this.supabase.admin
      .from('empresas')
      .update({
        bloqueado,
        bloqueado_em: bloqueado ? new Date().toISOString() : null,
        bloqueado_motivo: bloqueado ? motivo : null,
        bloqueado_por: bloqueado ? executadoPorId : null,
      })
      .eq('id', id);

    if (error) {
      throw new InternalServerErrorException(`Falha ao alterar bloqueio da empresa: ${error.message}`);
    }
  }

  private mapear(linha: LinhaEmpresa): Empresa {
    return {
      id: linha.id,
      contadorId: linha.contador_id,
      tipo: linha.tipo,
      tipoPessoa: linha.tipo_pessoa,
      razaoSocial: linha.razao_social,
      nomeFantasia: linha.nome_fantasia,
      email: linha.email,
      cnpj: linha.cnpj,
      crc: linha.crc,
      regimeTributario: linha.regime_tributario,
      apuracaoIbsCbsHibrida: linha.apuracao_ibs_cbs_hibrida,
      modoAcessoSerpro: linha.modo_acesso_serpro,
      inscricaoMunicipal: linha.inscricao_municipal,
      codigoMunicipio: linha.codigo_municipio,
      cnaePrincipal: linha.cnae_principal,
      regimeEspecialTributacao: linha.regime_especial_tributacao,
      regimeApuracaoSimplesNacional: linha.regime_apuracao_simples_nacional,
      status: linha.status,
      bloqueado: linha.bloqueado,
      planoNome: null,
      emailLogin: null,
      usuarioLoginId: null,
      pagbankAccountId: linha.pagbank_account_id,
      bancoPagbankId: linha.banco_pagbank_id,
      contaContabilPagbankId: linha.conta_contabil_pagbank_id,
      modulosLiberados: linha.modulos_liberados,
      cep: linha.cep,
      endereco: linha.endereco,
      numero: linha.numero,
      complemento: linha.complemento,
      bairro: linha.bairro,
      cidade: linha.cidade,
      estado: linha.estado,
    };
  }

  async atualizarPagbankConta(
    id: string,
    dados: { pagbankAccountId?: string | null; bancoPagbankId?: string | null; contaContabilPagbankId?: string | null },
  ): Promise<void> {
    const campos: Record<string, unknown> = {};
    if (dados.pagbankAccountId !== undefined) campos.pagbank_account_id = dados.pagbankAccountId;
    if (dados.bancoPagbankId !== undefined) campos.banco_pagbank_id = dados.bancoPagbankId;
    if (dados.contaContabilPagbankId !== undefined) campos.conta_contabil_pagbank_id = dados.contaContabilPagbankId;

    const { error } = await this.supabase.admin.from('empresas').update(campos).eq('id', id);
    if (error) {
      throw new InternalServerErrorException(`Falha ao atualizar conta PagBank da empresa: ${error.message}`);
    }
  }

  async atualizarCredenciaisCifradas(id: string, dadosCifrados: Partial<CredenciaisEmpresa>): Promise<void> {
    const campos: Record<string, unknown> = {};
    if (dadosCifrados.senhaCertificado !== undefined) campos.senha_certificado_cifrada = dadosCifrados.senhaCertificado;
    if (dadosCifrados.senhaGov !== undefined) campos.senha_gov_cifrada = dadosCifrados.senhaGov;
    if (dadosCifrados.senhaPrefeituraAnanindeua !== undefined)
      campos.senha_prefeitura_ananindeua_cifrada = dadosCifrados.senhaPrefeituraAnanindeua;
    if (dadosCifrados.senhaPrefeituraBelem !== undefined) campos.senha_prefeitura_belem_cifrada = dadosCifrados.senhaPrefeituraBelem;
    if (dadosCifrados.senhaSerpro !== undefined) campos.senha_serpro_cifrada = dadosCifrados.senhaSerpro;
    if (dadosCifrados.senhaSimples !== undefined) campos.senha_simples_cifrada = dadosCifrados.senhaSimples;
    if (dadosCifrados.senhaSisgatBombeiro !== undefined) campos.senha_sisgat_bombeiro_cifrada = dadosCifrados.senhaSisgatBombeiro;

    const { error } = await this.supabase.admin.from('empresas').update(campos).eq('id', id);
    if (error) {
      throw new InternalServerErrorException(`Falha ao atualizar credenciais da empresa: ${error.message}`);
    }
  }

  async obterCredenciaisCifradas(id: string): Promise<CredenciaisEmpresa | null> {
    const { data, error } = await this.supabase.admin
      .from('empresas')
      .select(COLUNAS_CREDENCIAIS)
      .eq('id', id)
      .maybeSingle();

    if (error) {
      throw new InternalServerErrorException(`Falha ao buscar credenciais da empresa: ${error.message}`);
    }
    if (!data) return null;

    const linha = data as unknown as LinhaCredenciaisCifradas;
    return {
      senhaCertificado: linha.senha_certificado_cifrada,
      senhaGov: linha.senha_gov_cifrada,
      senhaPrefeituraAnanindeua: linha.senha_prefeitura_ananindeua_cifrada,
      senhaPrefeituraBelem: linha.senha_prefeitura_belem_cifrada,
      senhaSerpro: linha.senha_serpro_cifrada,
      senhaSimples: linha.senha_simples_cifrada,
      senhaSisgatBombeiro: linha.senha_sisgat_bombeiro_cifrada,
    };
  }
}
