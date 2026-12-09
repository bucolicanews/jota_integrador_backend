import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import {
  DadosAtualizarFuncionario,
  DadosNovoFuncionario,
  Funcionario,
  FuncionariosRepositorioPort,
} from '../aplicacao/portas/funcionarios-repositorio.port';

interface LinhaFuncionario {
  id: string;
  empresa_id: string;
  usuario_id: string | null;
  nome: string;
  cpf: string;
  pis: string | null;
  cargo: string | null;
  categoria_esocial: string | null;
  salario_base: number;
  qtde_dependentes: number;
  data_admissao: string;
  data_demissao: string | null;
  ativo: boolean;
  criado_em: string;
  carga_horaria_semanal: number | null;
  tipo_escala: string | null;
  dias_folga_fixos: string[] | null;
  cbo: string | null;
  grau_instrucao: string | null;
  nacionalidade: string | null;
  raca_cor: string | null;
  ctps_numero: string | null;
  ctps_serie: string | null;
  ctps_uf: string | null;
  tipo_admissao: string | null;
  endereco_cep: string | null;
  endereco_logradouro: string | null;
  endereco_numero: string | null;
  endereco_complemento: string | null;
  endereco_bairro: string | null;
  endereco_municipio_codigo_ibge: string | null;
  endereco_uf: string | null;
}

const COLUNAS = 'id, empresa_id, usuario_id, nome, cpf, pis, cargo, categoria_esocial, salario_base, qtde_dependentes, data_admissao, data_demissao, ativo, criado_em, carga_horaria_semanal, tipo_escala, dias_folga_fixos, cbo, grau_instrucao, nacionalidade, raca_cor, ctps_numero, ctps_serie, ctps_uf, tipo_admissao, endereco_cep, endereco_logradouro, endereco_numero, endereco_complemento, endereco_bairro, endereco_municipio_codigo_ibge, endereco_uf';

function mapear(linha: LinhaFuncionario): Funcionario {
  return {
    id: linha.id,
    empresaId: linha.empresa_id,
    usuarioId: linha.usuario_id,
    nome: linha.nome,
    cpf: linha.cpf,
    pis: linha.pis,
    cargo: linha.cargo,
    categoriaEsocial: linha.categoria_esocial,
    salarioBase: linha.salario_base,
    qtdeDependentes: linha.qtde_dependentes,
    dataAdmissao: linha.data_admissao,
    dataDemissao: linha.data_demissao,
    ativo: linha.ativo,
    criadoEm: linha.criado_em,
    cargaHorariaSemanal: linha.carga_horaria_semanal,
    tipoEscala: linha.tipo_escala,
    diasFolgaFixos: linha.dias_folga_fixos,
    cbo: linha.cbo,
    grauInstrucao: linha.grau_instrucao,
    nacionalidade: linha.nacionalidade,
    racaCor: linha.raca_cor,
    ctpsNumero: linha.ctps_numero,
    ctpsSerie: linha.ctps_serie,
    ctpsUf: linha.ctps_uf,
    tipoAdmissao: linha.tipo_admissao,
    enderecoCep: linha.endereco_cep,
    enderecoLogradouro: linha.endereco_logradouro,
    enderecoNumero: linha.endereco_numero,
    enderecoComplemento: linha.endereco_complemento,
    enderecoBairro: linha.endereco_bairro,
    enderecoMunicipioCodigoIbge: linha.endereco_municipio_codigo_ibge,
    enderecoUf: linha.endereco_uf,
  };
}

@Injectable()
export class FuncionariosRepositorioSupabase implements FuncionariosRepositorioPort {
  constructor(private readonly supabase: SupabaseService) {}

  async criar(dados: DadosNovoFuncionario): Promise<Funcionario> {
    const { data, error } = await this.supabase.admin
      .from('funcionarios')
      .insert({
        empresa_id: dados.empresaId,
        usuario_id: dados.usuarioId,
        nome: dados.nome,
        cpf: dados.cpf,
        pis: dados.pis,
        cargo: dados.cargo,
        categoria_esocial: dados.categoriaEsocial,
        salario_base: dados.salarioBase,
        qtde_dependentes: dados.qtdeDependentes,
        data_admissao: dados.dataAdmissao,
        criado_por: dados.criadoPor,
        carga_horaria_semanal: dados.cargaHorariaSemanal ?? null,
        tipo_escala: dados.tipoEscala ?? null,
        dias_folga_fixos: dados.diasFolgaFixos ?? null,
        cbo: dados.cbo ?? null,
        grau_instrucao: dados.grauInstrucao ?? null,
        nacionalidade: dados.nacionalidade ?? null,
        raca_cor: dados.racaCor ?? null,
        ctps_numero: dados.ctpsNumero ?? null,
        ctps_serie: dados.ctpsSerie ?? null,
        ctps_uf: dados.ctpsUf ?? null,
        tipo_admissao: dados.tipoAdmissao ?? null,
        endereco_cep: dados.enderecoCep ?? null,
        endereco_logradouro: dados.enderecoLogradouro ?? null,
        endereco_numero: dados.enderecoNumero ?? null,
        endereco_complemento: dados.enderecoComplemento ?? null,
        endereco_bairro: dados.enderecoBairro ?? null,
        endereco_municipio_codigo_ibge: dados.enderecoMunicipioCodigoIbge ?? null,
        endereco_uf: dados.enderecoUf ?? null,
      })
      .select(COLUNAS)
      .single();

    if (error || !data) throw new InternalServerErrorException(`Falha ao cadastrar funcionário: ${error?.message}`);
    return mapear(data as LinhaFuncionario);
  }

  async buscarPorId(id: string, empresaId: string): Promise<Funcionario | null> {
    const { data, error } = await this.supabase.admin.from('funcionarios').select(COLUNAS).eq('id', id).eq('empresa_id', empresaId).maybeSingle();

    if (error) throw new InternalServerErrorException(`Falha ao buscar funcionário: ${error.message}`);
    return data ? mapear(data as LinhaFuncionario) : null;
  }

  async buscarPorUsuarioId(usuarioId: string): Promise<Funcionario | null> {
    const { data, error } = await this.supabase.admin.from('funcionarios').select(COLUNAS).eq('usuario_id', usuarioId).maybeSingle();

    if (error) throw new InternalServerErrorException(`Falha ao buscar funcionário por usuário: ${error.message}`);
    return data ? mapear(data as LinhaFuncionario) : null;
  }

  async listarPorEmpresa(empresaId: string, somenteAtivos = true): Promise<Funcionario[]> {
    let query = this.supabase.admin.from('funcionarios').select(COLUNAS).eq('empresa_id', empresaId).order('nome');
    if (somenteAtivos) query = query.eq('ativo', true);

    const { data, error } = await query;
    if (error) throw new InternalServerErrorException(`Falha ao listar funcionários: ${error.message}`);
    return (data as LinhaFuncionario[]).map(mapear);
  }

  async atualizar(id: string, dados: DadosAtualizarFuncionario): Promise<void> {
    const atualizacao: Record<string, unknown> = {};
    if (dados.nome !== undefined) atualizacao.nome = dados.nome;
    if (dados.cargo !== undefined) atualizacao.cargo = dados.cargo;
    if (dados.categoriaEsocial !== undefined) atualizacao.categoria_esocial = dados.categoriaEsocial;
    if (dados.salarioBase !== undefined) atualizacao.salario_base = dados.salarioBase;
    if (dados.qtdeDependentes !== undefined) atualizacao.qtde_dependentes = dados.qtdeDependentes;
    if (dados.dataDemissao !== undefined) atualizacao.data_demissao = dados.dataDemissao;
    if (dados.usuarioId !== undefined) atualizacao.usuario_id = dados.usuarioId;
    if (dados.cargaHorariaSemanal !== undefined) atualizacao.carga_horaria_semanal = dados.cargaHorariaSemanal;
    if (dados.tipoEscala !== undefined) atualizacao.tipo_escala = dados.tipoEscala;
    if (dados.diasFolgaFixos !== undefined) atualizacao.dias_folga_fixos = dados.diasFolgaFixos;
    if (dados.cbo !== undefined) atualizacao.cbo = dados.cbo;
    if (dados.grauInstrucao !== undefined) atualizacao.grau_instrucao = dados.grauInstrucao;
    if (dados.nacionalidade !== undefined) atualizacao.nacionalidade = dados.nacionalidade;
    if (dados.racaCor !== undefined) atualizacao.raca_cor = dados.racaCor;
    if (dados.ctpsNumero !== undefined) atualizacao.ctps_numero = dados.ctpsNumero;
    if (dados.ctpsSerie !== undefined) atualizacao.ctps_serie = dados.ctpsSerie;
    if (dados.ctpsUf !== undefined) atualizacao.ctps_uf = dados.ctpsUf;
    if (dados.tipoAdmissao !== undefined) atualizacao.tipo_admissao = dados.tipoAdmissao;
    if (dados.enderecoCep !== undefined) atualizacao.endereco_cep = dados.enderecoCep;
    if (dados.enderecoLogradouro !== undefined) atualizacao.endereco_logradouro = dados.enderecoLogradouro;
    if (dados.enderecoNumero !== undefined) atualizacao.endereco_numero = dados.enderecoNumero;
    if (dados.enderecoComplemento !== undefined) atualizacao.endereco_complemento = dados.enderecoComplemento;
    if (dados.enderecoBairro !== undefined) atualizacao.endereco_bairro = dados.enderecoBairro;
    if (dados.enderecoMunicipioCodigoIbge !== undefined) atualizacao.endereco_municipio_codigo_ibge = dados.enderecoMunicipioCodigoIbge;
    if (dados.enderecoUf !== undefined) atualizacao.endereco_uf = dados.enderecoUf;

    const { error } = await this.supabase.admin.from('funcionarios').update(atualizacao).eq('id', id);
    if (error) throw new InternalServerErrorException(`Falha ao atualizar funcionário: ${error.message}`);
  }

  async marcarAtivo(id: string, ativo: boolean): Promise<void> {
    const { error } = await this.supabase.admin.from('funcionarios').update({ ativo }).eq('id', id);
    if (error) throw new InternalServerErrorException(`Falha ao atualizar status do funcionário: ${error.message}`);
  }
}
