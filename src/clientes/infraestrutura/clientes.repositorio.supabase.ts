import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import { TipoPessoaCliente } from '../dominio/cliente';
import { Cliente, ClientesRepositorioPort, DadosCliente } from '../aplicacao/portas/clientes-repositorio.port';

interface Linha {
  id: string;
  empresa_id: string;
  nome: string;
  razao_social: string | null;
  documento: string | null;
  email: string | null;
  telefone: string | null;
  cep: string | null;
  endereco: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  estado: string | null;
  tipo_pessoa: TipoPessoaCliente;
  socio_nome: string | null;
  socio_documento: string | null;
  ativo: boolean;
  empresa_vinculada_id: string | null;
}

const COLUNAS =
  'id, empresa_id, nome, razao_social, documento, email, telefone, cep, endereco, numero, complemento, bairro, cidade, estado, tipo_pessoa, socio_nome, socio_documento, ativo, empresa_vinculada_id';

@Injectable()
export class ClientesRepositorioSupabase implements ClientesRepositorioPort {
  constructor(private readonly supabase: SupabaseService) {}

  async criar(dados: DadosCliente): Promise<Cliente> {
    const { data, error } = await this.supabase.admin
      .from('clientes')
      .insert({
        empresa_id: dados.empresaId,
        nome: dados.nome,
        razao_social: dados.razaoSocial ?? null,
        documento: dados.documento ?? null,
        email: dados.email ?? null,
        telefone: dados.telefone ?? null,
        cep: dados.cep ?? null,
        endereco: dados.endereco ?? null,
        numero: dados.numero ?? null,
        complemento: dados.complemento ?? null,
        bairro: dados.bairro ?? null,
        cidade: dados.cidade ?? null,
        estado: dados.estado ?? null,
        tipo_pessoa: dados.tipoPessoa ?? 'juridica',
        socio_nome: dados.socioNome ?? null,
        socio_documento: dados.socioDocumento ?? null,
        empresa_vinculada_id: dados.empresaVinculadaId ?? null,
      })
      .select(COLUNAS)
      .single();
    if (error) throw new InternalServerErrorException(`Falha ao criar cliente: ${error.message}`);
    return this.mapear(data as Linha);
  }

  async listarPorEmpresa(empresaId: string, apenasAtivos?: boolean): Promise<Cliente[]> {
    let query = this.supabase.admin.from('clientes').select(COLUNAS).eq('empresa_id', empresaId).order('nome');
    if (apenasAtivos) query = query.eq('ativo', true);
    const { data, error } = await query;
    if (error) throw new InternalServerErrorException(`Falha ao listar clientes: ${error.message}`);
    return (data as Linha[]).map((linha) => this.mapear(linha));
  }

  async obterPorId(id: string): Promise<Cliente | null> {
    const { data, error } = await this.supabase.admin.from('clientes').select(COLUNAS).eq('id', id).maybeSingle();
    if (error) throw new InternalServerErrorException(`Falha ao buscar cliente: ${error.message}`);
    return data ? this.mapear(data as Linha) : null;
  }

  async buscarPorDocumento(empresaId: string, documento: string): Promise<Cliente | null> {
    const { data, error } = await this.supabase.admin
      .from('clientes')
      .select(COLUNAS)
      .eq('empresa_id', empresaId)
      .eq('documento', documento)
      .maybeSingle();
    if (error) throw new InternalServerErrorException(`Falha ao buscar cliente por documento: ${error.message}`);
    return data ? this.mapear(data as Linha) : null;
  }

  async atualizar(id: string, dados: Partial<DadosCliente>): Promise<void> {
    const campos: Record<string, unknown> = {};
    if (dados.nome !== undefined) campos.nome = dados.nome;
    if (dados.razaoSocial !== undefined) campos.razao_social = dados.razaoSocial;
    if (dados.documento !== undefined) campos.documento = dados.documento;
    if (dados.email !== undefined) campos.email = dados.email;
    if (dados.telefone !== undefined) campos.telefone = dados.telefone;
    if (dados.cep !== undefined) campos.cep = dados.cep;
    if (dados.endereco !== undefined) campos.endereco = dados.endereco;
    if (dados.numero !== undefined) campos.numero = dados.numero;
    if (dados.complemento !== undefined) campos.complemento = dados.complemento;
    if (dados.bairro !== undefined) campos.bairro = dados.bairro;
    if (dados.cidade !== undefined) campos.cidade = dados.cidade;
    if (dados.estado !== undefined) campos.estado = dados.estado;
    if (dados.tipoPessoa !== undefined) campos.tipo_pessoa = dados.tipoPessoa;
    if (dados.socioNome !== undefined) campos.socio_nome = dados.socioNome;
    if (dados.socioDocumento !== undefined) campos.socio_documento = dados.socioDocumento;
    if (dados.empresaVinculadaId !== undefined) campos.empresa_vinculada_id = dados.empresaVinculadaId;

    const { error } = await this.supabase.admin.from('clientes').update(campos).eq('id', id);
    if (error) throw new InternalServerErrorException(`Falha ao atualizar cliente: ${error.message}`);
  }

  async marcarAtivo(id: string, ativo: boolean): Promise<void> {
    const { error } = await this.supabase.admin.from('clientes').update({ ativo }).eq('id', id);
    if (error) throw new InternalServerErrorException(`Falha ao atualizar status do cliente: ${error.message}`);
  }

  private mapear(linha: Linha): Cliente {
    return {
      id: linha.id,
      empresaId: linha.empresa_id,
      nome: linha.nome,
      razaoSocial: linha.razao_social,
      documento: linha.documento,
      email: linha.email,
      telefone: linha.telefone,
      cep: linha.cep,
      endereco: linha.endereco,
      numero: linha.numero,
      complemento: linha.complemento,
      bairro: linha.bairro,
      cidade: linha.cidade,
      estado: linha.estado,
      tipoPessoa: linha.tipo_pessoa,
      socioNome: linha.socio_nome,
      socioDocumento: linha.socio_documento,
      ativo: linha.ativo,
      empresaVinculadaId: linha.empresa_vinculada_id,
    };
  }
}
