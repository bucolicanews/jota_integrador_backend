import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import {
  ArquivoImportacaoEsocial,
  ConfiguracaoLancamentosEsocial,
  DadosCriarImportacaoEsocial,
  DadosSalvarConfiguracaoLancamentosEsocial,
  EsocialRepositorioPort,
  FiltroImportacoesEsocial,
  ImportacaoEsocial,
  TituloGeradoImportacaoEsocial,
} from '../aplicacao/portas/esocial-repositorio.port';

/** Mesmos 4 fornecedores literais gravados por ImportarRemuneracaoEsocialUseCase -- nunca
 * confundir com título a pagar manual que por acaso use nome parecido (por isso o filtro é
 * pela lista exata, não um ILIKE amplo). */
const FORNECEDORES_FOLHA_ESOCIAL = ['Folha -- Salários', 'Folha -- Pró-labore', 'Folha -- INSS a recolher', 'Folha -- FGTS a recolher'] as const;

interface LinhaConfig {
  empresa_id: string;
  conta_despesa_salario_id: string;
  conta_despesa_pro_labore_id: string;
  conta_despesa_inss_id: string;
  conta_passivo_inss_id: string;
  conta_passivo_salario_a_pagar_id: string;
  conta_passivo_pro_labore_a_pagar_id: string;
  conta_despesa_fgts_id: string | null;
  conta_passivo_fgts_id: string | null;
}

const COLUNAS_CONFIG =
  'empresa_id, conta_despesa_salario_id, conta_despesa_pro_labore_id, conta_despesa_inss_id, conta_passivo_inss_id, conta_passivo_salario_a_pagar_id, conta_passivo_pro_labore_a_pagar_id, conta_despesa_fgts_id, conta_passivo_fgts_id';

interface LinhaImportacao {
  id: string;
  empresa_id: string;
  competencia: string;
  status: 'sem_lancamento' | 'com_lancamento';
  bruto_salarios: number;
  bruto_pro_labore: number;
  total_inss: number;
  total_fgts: number;
  criado_em: string;
  importacoes_esocial_arquivos: { count: number }[];
}

const COLUNAS_IMPORTACAO =
  'id, empresa_id, competencia, status, bruto_salarios, bruto_pro_labore, total_inss, total_fgts, criado_em, importacoes_esocial_arquivos(count)';

function mapearImportacao(linha: LinhaImportacao): ImportacaoEsocial {
  return {
    id: linha.id,
    empresaId: linha.empresa_id,
    competencia: linha.competencia,
    status: linha.status,
    brutoSalarios: linha.bruto_salarios,
    brutoProLabore: linha.bruto_pro_labore,
    totalInss: linha.total_inss,
    totalFgts: linha.total_fgts,
    quantidadeArquivos: linha.importacoes_esocial_arquivos?.[0]?.count ?? 0,
    criadoEm: linha.criado_em,
  };
}

@Injectable()
export class EsocialRepositorioSupabase implements EsocialRepositorioPort {
  constructor(private readonly supabase: SupabaseService) {}

  async buscarConfiguracaoLancamentos(empresaId: string): Promise<ConfiguracaoLancamentosEsocial | null> {
    const { data, error } = await this.supabase.admin
      .from('configuracoes_lancamentos_esocial')
      .select(COLUNAS_CONFIG)
      .eq('empresa_id', empresaId)
      .maybeSingle();
    if (error) throw new InternalServerErrorException(`Falha ao buscar configuração de lançamentos eSocial: ${error.message}`);
    if (!data) return null;
    const linha = data as LinhaConfig;
    return {
      empresaId: linha.empresa_id,
      contaDespesaSalarioId: linha.conta_despesa_salario_id,
      contaDespesaProLaboreId: linha.conta_despesa_pro_labore_id,
      contaDespesaInssId: linha.conta_despesa_inss_id,
      contaPassivoInssId: linha.conta_passivo_inss_id,
      contaPassivoSalarioAPagarId: linha.conta_passivo_salario_a_pagar_id,
      contaPassivoProLaboreAPagarId: linha.conta_passivo_pro_labore_a_pagar_id,
      contaDespesaFgtsId: linha.conta_despesa_fgts_id,
      contaPassivoFgtsId: linha.conta_passivo_fgts_id,
    };
  }

  async salvarConfiguracaoLancamentos(dados: DadosSalvarConfiguracaoLancamentosEsocial): Promise<void> {
    const { error } = await this.supabase.admin.from('configuracoes_lancamentos_esocial').upsert({
      empresa_id: dados.empresaId,
      conta_despesa_salario_id: dados.contaDespesaSalarioId,
      conta_despesa_pro_labore_id: dados.contaDespesaProLaboreId,
      conta_despesa_inss_id: dados.contaDespesaInssId,
      conta_passivo_inss_id: dados.contaPassivoInssId,
      conta_passivo_salario_a_pagar_id: dados.contaPassivoSalarioAPagarId,
      conta_passivo_pro_labore_a_pagar_id: dados.contaPassivoProLaboreAPagarId,
      conta_despesa_fgts_id: dados.contaDespesaFgtsId,
      conta_passivo_fgts_id: dados.contaPassivoFgtsId,
      atualizado_por: dados.atualizadoPor,
      atualizado_em: new Date().toISOString(),
    });
    if (error) throw new InternalServerErrorException(`Falha ao salvar configuração de lançamentos eSocial: ${error.message}`);
  }

  async listarImportacoes(empresaId: string, filtro: FiltroImportacoesEsocial): Promise<ImportacaoEsocial[]> {
    let query = this.supabase.admin.from('importacoes_esocial').select(COLUNAS_IMPORTACAO).eq('empresa_id', empresaId);

    // competência é sempre 'YYYY-MM' -- filtro de ano/mês vira prefixo/igualdade direta.
    if (filtro.ano && filtro.mes) {
      query = query.eq('competencia', `${filtro.ano}-${String(filtro.mes).padStart(2, '0')}`);
    } else if (filtro.ano) {
      query = query.like('competencia', `${filtro.ano}-%`);
    }

    const { data, error } = await query.order('competencia', { ascending: false });
    if (error) throw new InternalServerErrorException(`Falha ao listar importações do eSocial: ${error.message}`);
    return (data ?? []).map((linha) => mapearImportacao(linha as unknown as LinhaImportacao));
  }

  async buscarImportacaoPorCompetencia(empresaId: string, competencia: string): Promise<ImportacaoEsocial | null> {
    const { data, error } = await this.supabase.admin
      .from('importacoes_esocial')
      .select(COLUNAS_IMPORTACAO)
      .eq('empresa_id', empresaId)
      .eq('competencia', competencia)
      .maybeSingle();
    if (error) throw new InternalServerErrorException(`Falha ao buscar importação do eSocial: ${error.message}`);
    return data ? mapearImportacao(data as unknown as LinhaImportacao) : null;
  }

  async obterImportacaoPorId(id: string): Promise<ImportacaoEsocial | null> {
    const { data, error } = await this.supabase.admin.from('importacoes_esocial').select(COLUNAS_IMPORTACAO).eq('id', id).maybeSingle();
    if (error) throw new InternalServerErrorException(`Falha ao buscar importação do eSocial: ${error.message}`);
    return data ? mapearImportacao(data as unknown as LinhaImportacao) : null;
  }

  async criarImportacao(dados: DadosCriarImportacaoEsocial): Promise<ImportacaoEsocial> {
    const { data, error } = await this.supabase.admin
      .from('importacoes_esocial')
      .insert({
        empresa_id: dados.empresaId,
        competencia: dados.competencia,
        status: dados.status,
        bruto_salarios: dados.brutoSalarios,
        bruto_pro_labore: dados.brutoProLabore,
        total_inss: dados.totalInss,
        total_fgts: dados.totalFgts,
        criado_por: dados.criadoPor,
      })
      .select('id')
      .single();
    if (error) throw new InternalServerErrorException(`Falha ao criar importação do eSocial: ${error.message}`);

    const importacaoId = (data as { id: string }).id;
    if (dados.arquivos.length > 0) {
      const { error: erroArquivos } = await this.supabase.admin.from('importacoes_esocial_arquivos').insert(
        dados.arquivos.map((arquivo: ArquivoImportacaoEsocial) => ({
          importacao_id: importacaoId,
          empresa_id: dados.empresaId,
          cpf_trab: arquivo.cpfTrab,
          cod_categ: arquivo.codCateg,
          classificacao: arquivo.classificacao,
          bruto: arquivo.bruto,
          inss: arquivo.inss,
        })),
      );
      if (erroArquivos) throw new InternalServerErrorException(`Falha ao salvar arquivos da importação do eSocial: ${erroArquivos.message}`);
    }

    const criada = await this.obterImportacaoPorId(importacaoId);
    if (!criada) throw new InternalServerErrorException('Importação do eSocial não encontrada imediatamente após criar');
    return criada;
  }

  async marcarImportacaoComLancamento(id: string): Promise<void> {
    const { error } = await this.supabase.admin.from('importacoes_esocial').update({ status: 'com_lancamento' }).eq('id', id);
    if (error) throw new InternalServerErrorException(`Falha ao marcar importação do eSocial como lançada: ${error.message}`);
  }

  async excluirImportacao(id: string): Promise<void> {
    // importacoes_esocial_arquivos cai em cascade (on delete cascade na FK).
    const { error } = await this.supabase.admin.from('importacoes_esocial').delete().eq('id', id);
    if (error) throw new InternalServerErrorException(`Falha ao excluir importação do eSocial: ${error.message}`);
  }

  async buscarTitulosGeradosDaCompetencia(empresaId: string, competencia: string): Promise<TituloGeradoImportacaoEsocial[]> {
    const { data: contas, error: erroContas } = await this.supabase.admin
      .from('contas_pagar')
      .select('id')
      .eq('empresa_id', empresaId)
      .eq('data_emissao', `${competencia}-01`)
      .eq('cancelada', false)
      .in('fornecedor', FORNECEDORES_FOLHA_ESOCIAL);
    if (erroContas) throw new InternalServerErrorException(`Falha ao buscar títulos da importação do eSocial: ${erroContas.message}`);

    const contaPagarIds = (contas ?? []).map((c) => (c as { id: string }).id);
    if (contaPagarIds.length === 0) return [];

    // documento_referencia é text (não uuid) -- precisa comparar como string, mesmo padrão
    // de todo lançamento ligado a conta a pagar (ver CriarContaPagarUseCase).
    const { data: lancamentos, error: erroLancamentos } = await this.supabase.admin
      .from('lancamentos_contabeis')
      .select('id, documento_referencia')
      .eq('origem', 'contas_a_pagar')
      .eq('estornado', false)
      .in('documento_referencia', contaPagarIds);
    if (erroLancamentos) throw new InternalServerErrorException(`Falha ao buscar lançamentos da importação do eSocial: ${erroLancamentos.message}`);

    const lancamentoPorConta = new Map<string, string>();
    for (const linha of (lancamentos ?? []) as { id: string; documento_referencia: string }[]) {
      lancamentoPorConta.set(linha.documento_referencia, linha.id);
    }

    return contaPagarIds.map((contaPagarId) => ({ contaPagarId, lancamentoId: lancamentoPorConta.get(contaPagarId) ?? null }));
  }
}
