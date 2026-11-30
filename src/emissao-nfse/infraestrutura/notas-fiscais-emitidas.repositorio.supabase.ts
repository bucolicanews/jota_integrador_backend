import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import { DadosNovaNotaFiscalEmitida, NotaFiscalEmitida, SituacaoNotaFiscalEmitida } from '../dominio/nota-fiscal-emitida';
import { ErroTransmissaoDps } from '../dominio/resultado-transmissao-dps';
import {
  ConfiguracaoLancamentosNfse,
  DadosConciliacaoExterna,
  DadosEdicaoRascunho,
  DadosResultadoTransmissao,
  DadosSalvarConfiguracaoLancamentosNfse,
  NotasFiscaisEmitidasRepositorioPort,
} from '../aplicacao/portas/notas-fiscais-emitidas-repositorio.port';

interface LinhaConfigLancamentosNfse {
  empresa_id: string;
  conta_ativo_id: string;
  conta_receita_id: string;
  conta_caixa_id: string | null;
}

const COLUNAS_CONFIG_LANCAMENTOS = 'empresa_id, conta_ativo_id, conta_receita_id, conta_caixa_id';

interface LinhaNotaFiscalEmitida {
  id: string;
  empresa_id: string;
  serie: string;
  numero_dps: number;
  id_dps: string;
  chave_acesso: string | null;
  numero_nfse: string | null;
  situacao: SituacaoNotaFiscalEmitida;
  xml_dps_assinado_ref: string;
  xml_nfse_ref: string | null;
  erros_transmissao: ErroTransmissaoDps[] | null;
  tomador_cnpj: string | null;
  tomador_cpf: string | null;
  tomador_nome: string | null;
  tomador_cliente_id: string | null;
  tomador_email: string | null;
  tomador_cep: string | null;
  tomador_endereco: string | null;
  tomador_numero: string | null;
  tomador_complemento: string | null;
  tomador_bairro: string | null;
  tomador_cidade: string | null;
  tomador_estado: string | null;
  codigo_tributacao_nacional: string;
  data_competencia: string;
  valor_servico: number;
  valor_iss: number;
  nfse_substituta_id: string | null;
  substitui_nfse_emitida_id: string | null;
  situacao_lancamento: 'sem_lancamento' | 'com_lancamento';
  criado_em: string;
}

const COLUNAS_SELECT =
  'id, empresa_id, serie, numero_dps, id_dps, chave_acesso, numero_nfse, situacao, xml_dps_assinado_ref, xml_nfse_ref, erros_transmissao, tomador_cnpj, tomador_cpf, tomador_nome, tomador_cliente_id, tomador_email, tomador_cep, tomador_endereco, tomador_numero, tomador_complemento, tomador_bairro, tomador_cidade, tomador_estado, codigo_tributacao_nacional, data_competencia, valor_servico, valor_iss, nfse_substituta_id, substitui_nfse_emitida_id, situacao_lancamento, criado_em';

@Injectable()
export class NotasFiscaisEmitidasRepositorioSupabase implements NotasFiscaisEmitidasRepositorioPort {
  constructor(private readonly supabase: SupabaseService) {}

  async criar(dados: DadosNovaNotaFiscalEmitida): Promise<NotaFiscalEmitida> {
    const { data, error } = await this.supabase.admin
      .from('notas_fiscais_emitidas')
      .insert({
        empresa_id: dados.empresaId,
        serie: dados.serie,
        numero_dps: dados.numeroDps,
        id_dps: dados.idDps,
        chave_acesso: dados.chaveAcesso,
        numero_nfse: dados.numeroNfse,
        situacao: dados.situacao,
        xml_dps_assinado_ref: dados.xmlDpsAssinadoRef,
        xml_nfse_ref: dados.xmlNfseRef,
        erros_transmissao: dados.errosTransmissao,
        tomador_cnpj: dados.tomadorCnpj,
        tomador_cpf: dados.tomadorCpf,
        tomador_nome: dados.tomadorNome,
        tomador_cliente_id: dados.tomadorClienteId,
        tomador_email: dados.tomadorEmail,
        tomador_cep: dados.tomadorCep,
        tomador_endereco: dados.tomadorEndereco,
        tomador_numero: dados.tomadorNumero,
        tomador_complemento: dados.tomadorComplemento,
        tomador_bairro: dados.tomadorBairro,
        tomador_cidade: dados.tomadorCidade,
        tomador_estado: dados.tomadorEstado,
        codigo_tributacao_nacional: dados.codigoTributacaoNacional,
        data_competencia: dados.dataCompetencia,
        valor_servico: dados.valorServico,
        valor_iss: dados.valorIss,
        substitui_nfse_emitida_id: dados.substituiNfseEmitidaId,
      })
      .select(COLUNAS_SELECT)
      .single();

    if (error || !data) {
      throw new InternalServerErrorException(`Falha ao gravar NFS-e emitida: ${error?.message}`);
    }
    return this.mapear(data as LinhaNotaFiscalEmitida);
  }

  async buscarPorId(id: string, empresaId: string): Promise<NotaFiscalEmitida | null> {
    const { data, error } = await this.supabase.admin
      .from('notas_fiscais_emitidas')
      .select(COLUNAS_SELECT)
      .eq('id', id)
      .eq('empresa_id', empresaId)
      .maybeSingle();

    if (error) {
      throw new InternalServerErrorException(`Falha ao buscar NFS-e emitida: ${error.message}`);
    }
    return data ? this.mapear(data as LinhaNotaFiscalEmitida) : null;
  }

  async listarPorEmpresa(empresaId: string): Promise<NotaFiscalEmitida[]> {
    const { data, error } = await this.supabase.admin
      .from('notas_fiscais_emitidas')
      .select(COLUNAS_SELECT)
      .eq('empresa_id', empresaId)
      .order('criado_em', { ascending: false });

    if (error) {
      throw new InternalServerErrorException(`Falha ao listar NFS-e emitidas: ${error.message}`);
    }
    return (data as LinhaNotaFiscalEmitida[]).map((linha) => this.mapear(linha));
  }

  async registrarResultadoTransmissao(id: string, dados: DadosResultadoTransmissao): Promise<NotaFiscalEmitida> {
    const { data, error } = await this.supabase.admin
      .from('notas_fiscais_emitidas')
      .update({
        situacao: dados.situacao,
        chave_acesso: dados.chaveAcesso,
        numero_nfse: dados.numeroNfse,
        xml_nfse_ref: dados.xmlNfseRef,
        erros_transmissao: dados.errosTransmissao,
      })
      .eq('id', id)
      .select(COLUNAS_SELECT)
      .single();

    if (error || !data) {
      throw new InternalServerErrorException(`Falha ao registrar resultado da transmissão: ${error?.message}`);
    }
    return this.mapear(data as LinhaNotaFiscalEmitida);
  }

  async atualizarRascunho(id: string, dados: DadosEdicaoRascunho): Promise<NotaFiscalEmitida> {
    const { data, error } = await this.supabase.admin
      .from('notas_fiscais_emitidas')
      .update({
        id_dps: dados.idDps,
        xml_dps_assinado_ref: dados.xmlDpsAssinadoRef,
        situacao: 'rascunho',
        chave_acesso: null,
        numero_nfse: null,
        xml_nfse_ref: null,
        erros_transmissao: null,
        tomador_cnpj: dados.tomadorCnpj,
        tomador_cpf: dados.tomadorCpf,
        tomador_nome: dados.tomadorNome,
        tomador_cliente_id: dados.tomadorClienteId,
        tomador_email: dados.tomadorEmail,
        tomador_cep: dados.tomadorCep,
        tomador_endereco: dados.tomadorEndereco,
        tomador_numero: dados.tomadorNumero,
        tomador_complemento: dados.tomadorComplemento,
        tomador_bairro: dados.tomadorBairro,
        tomador_cidade: dados.tomadorCidade,
        tomador_estado: dados.tomadorEstado,
        codigo_tributacao_nacional: dados.codigoTributacaoNacional,
        data_competencia: dados.dataCompetencia,
        valor_servico: dados.valorServico,
        valor_iss: dados.valorIss,
      })
      .eq('id', id)
      .select(COLUNAS_SELECT)
      .single();

    if (error || !data) {
      throw new InternalServerErrorException(`Falha ao atualizar rascunho de NFS-e: ${error?.message}`);
    }
    return this.mapear(data as LinhaNotaFiscalEmitida);
  }

  async marcarCanceladaOuSubstituida(id: string, situacao: 'cancelada' | 'substituida', nfseSubstitutaId: string | null): Promise<void> {
    const { error } = await this.supabase.admin
      .from('notas_fiscais_emitidas')
      .update({ situacao, nfse_substituta_id: nfseSubstitutaId })
      .eq('id', id);

    if (error) {
      throw new InternalServerErrorException(`Falha ao atualizar situação da NFS-e emitida: ${error.message}`);
    }
  }

  async registrarConciliacaoExterna(id: string, dados: DadosConciliacaoExterna): Promise<NotaFiscalEmitida> {
    const { data, error } = await this.supabase.admin
      .from('notas_fiscais_emitidas')
      .update({
        situacao: 'conciliada_externamente',
        chave_acesso: dados.chaveAcesso,
        numero_nfse: dados.numeroNfse,
        xml_nfse_ref: dados.xmlNfseRef,
        erros_transmissao: null,
      })
      .eq('id', id)
      .select(COLUNAS_SELECT)
      .single();

    if (error || !data) {
      throw new InternalServerErrorException(`Falha ao registrar conciliação externa: ${error?.message}`);
    }
    return this.mapear(data as LinhaNotaFiscalEmitida);
  }

  async reverterConciliacaoExterna(id: string): Promise<void> {
    const { error } = await this.supabase.admin
      .from('notas_fiscais_emitidas')
      .update({
        situacao: 'rascunho',
        chave_acesso: null,
        numero_nfse: null,
        xml_nfse_ref: null,
        situacao_lancamento: 'sem_lancamento',
      })
      .eq('id', id);

    if (error) {
      throw new InternalServerErrorException(`Falha ao reverter conciliação externa: ${error.message}`);
    }
  }

  async marcarLancamentoEfetuado(id: string): Promise<void> {
    const { error } = await this.supabase.admin.from('notas_fiscais_emitidas').update({ situacao_lancamento: 'com_lancamento' }).eq('id', id);

    if (error) {
      throw new InternalServerErrorException(`Falha ao marcar lançamento efetuado: ${error.message}`);
    }
  }

  async buscarConfiguracaoLancamentos(empresaId: string): Promise<ConfiguracaoLancamentosNfse | null> {
    const { data, error } = await this.supabase.admin
      .from('configuracoes_lancamentos_nfse_emitida')
      .select(COLUNAS_CONFIG_LANCAMENTOS)
      .eq('empresa_id', empresaId)
      .maybeSingle();

    if (error) throw new InternalServerErrorException(`Falha ao buscar configuração de lançamentos de NFS-e: ${error.message}`);
    if (!data) return null;
    const linha = data as LinhaConfigLancamentosNfse;
    return {
      empresaId: linha.empresa_id,
      contaAtivoId: linha.conta_ativo_id,
      contaReceitaId: linha.conta_receita_id,
      contaCaixaId: linha.conta_caixa_id,
    };
  }

  async salvarConfiguracaoLancamentos(dados: DadosSalvarConfiguracaoLancamentosNfse): Promise<void> {
    const { error } = await this.supabase.admin.from('configuracoes_lancamentos_nfse_emitida').upsert({
      empresa_id: dados.empresaId,
      conta_ativo_id: dados.contaAtivoId,
      conta_receita_id: dados.contaReceitaId,
      conta_caixa_id: dados.contaCaixaId,
      atualizado_por: dados.atualizadoPor,
      atualizado_em: new Date().toISOString(),
    });

    if (error) throw new InternalServerErrorException(`Falha ao salvar configuração de lançamentos de NFS-e: ${error.message}`);
  }

  private mapear(linha: LinhaNotaFiscalEmitida): NotaFiscalEmitida {
    return {
      id: linha.id,
      empresaId: linha.empresa_id,
      serie: linha.serie,
      numeroDps: linha.numero_dps,
      idDps: linha.id_dps,
      chaveAcesso: linha.chave_acesso,
      numeroNfse: linha.numero_nfse,
      situacao: linha.situacao,
      xmlDpsAssinadoRef: linha.xml_dps_assinado_ref,
      xmlNfseRef: linha.xml_nfse_ref,
      errosTransmissao: linha.erros_transmissao,
      tomadorCnpj: linha.tomador_cnpj,
      tomadorCpf: linha.tomador_cpf,
      tomadorNome: linha.tomador_nome,
      tomadorClienteId: linha.tomador_cliente_id,
      tomadorEmail: linha.tomador_email,
      tomadorCep: linha.tomador_cep,
      tomadorEndereco: linha.tomador_endereco,
      tomadorNumero: linha.tomador_numero,
      tomadorComplemento: linha.tomador_complemento,
      tomadorBairro: linha.tomador_bairro,
      tomadorCidade: linha.tomador_cidade,
      tomadorEstado: linha.tomador_estado,
      codigoTributacaoNacional: linha.codigo_tributacao_nacional,
      dataCompetencia: linha.data_competencia,
      valorServico: linha.valor_servico,
      valorIss: linha.valor_iss,
      nfseSubstitutaId: linha.nfse_substituta_id,
      substituiNfseEmitidaId: linha.substitui_nfse_emitida_id,
      situacaoLancamento: linha.situacao_lancamento,
      criadoEm: linha.criado_em,
    };
  }
}
