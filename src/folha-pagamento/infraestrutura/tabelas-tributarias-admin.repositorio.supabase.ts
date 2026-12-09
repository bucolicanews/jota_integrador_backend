import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import { FaixaTributaria } from '../dominio/faixa-tributaria';
import {
  DadosNovaTabelaTributaria,
  TabelaTributariaAdmin,
  TabelasTributariasAdminRepositorioPort,
} from '../aplicacao/portas/tabelas-tributarias-admin-repositorio.port';
import { TipoTabelaTributaria } from '../aplicacao/portas/tabelas-tributarias-repositorio.port';

interface LinhaTabela {
  id: string;
  empresa_id: string | null;
  tipo: TipoTabelaTributaria;
  vigencia_inicio: string;
  vigencia_fim: string | null;
  descricao: string | null;
  parametros: Record<string, number>;
}

interface LinhaFaixa {
  ordem: number;
  valor_de: number;
  valor_ate: number | null;
  aliquota_percentual: number;
  parcela_deduzir: number;
}

const COLUNAS_TABELA = 'id, empresa_id, tipo, vigencia_inicio, vigencia_fim, descricao, parametros';
const COLUNAS_FAIXA = 'ordem, valor_de, valor_ate, aliquota_percentual, parcela_deduzir';

function mapearFaixa(linha: LinhaFaixa): FaixaTributaria {
  return { ordem: linha.ordem, valorDe: linha.valor_de, valorAte: linha.valor_ate, aliquotaPercentual: linha.aliquota_percentual, parcelaDeduzir: linha.parcela_deduzir };
}

@Injectable()
export class TabelasTributariasAdminRepositorioSupabase implements TabelasTributariasAdminRepositorioPort {
  constructor(private readonly supabase: SupabaseService) {}

  async listarTodas(empresaId: string | null, tipo?: TipoTabelaTributaria): Promise<TabelaTributariaAdmin[]> {
    let query = this.supabase.admin
      .from('tabelas_tributarias')
      .select(COLUNAS_TABELA)
      .order('tipo')
      .order('vigencia_inicio', { ascending: false });
    query = empresaId === null ? query.is('empresa_id', null) : query.eq('empresa_id', empresaId);
    if (tipo) query = query.eq('tipo', tipo);

    const { data: tabelas, error } = await query;
    if (error) throw new InternalServerErrorException(`Falha ao listar tabelas tributárias: ${error.message}`);
    if (!tabelas || tabelas.length === 0) return [];

    const ids = (tabelas as LinhaTabela[]).map((t) => t.id);
    const { data: faixas, error: erroFaixas } = await this.supabase.admin.from('tabelas_tributarias_faixas').select(`tabela_id, ${COLUNAS_FAIXA}`).in('tabela_id', ids).order('ordem');
    if (erroFaixas) throw new InternalServerErrorException(`Falha ao listar faixas das tabelas tributárias: ${erroFaixas.message}`);

    return (tabelas as LinhaTabela[]).map((tabela) => ({
      id: tabela.id,
      empresaId: tabela.empresa_id,
      tipo: tabela.tipo,
      vigenciaInicio: tabela.vigencia_inicio,
      vigenciaFim: tabela.vigencia_fim,
      descricao: tabela.descricao,
      parametros: tabela.parametros ?? {},
      faixas: ((faixas ?? []) as (LinhaFaixa & { tabela_id: string })[]).filter((f) => f.tabela_id === tabela.id).map(mapearFaixa),
    }));
  }

  async criar(dados: DadosNovaTabelaTributaria): Promise<TabelaTributariaAdmin> {
    const { data: tabela, error } = await this.supabase.admin
      .from('tabelas_tributarias')
      .insert({
        empresa_id: dados.empresaId,
        tipo: dados.tipo,
        vigencia_inicio: dados.vigenciaInicio,
        descricao: dados.descricao,
        parametros: dados.parametros,
      })
      .select(COLUNAS_TABELA)
      .single();

    if (error || !tabela) throw new InternalServerErrorException(`Falha ao criar tabela tributária: ${error?.message}`);

    let faixasSalvas: FaixaTributaria[] = [];
    if (dados.faixas.length > 0) {
      const linhas = dados.faixas.map((faixa) => ({
        tabela_id: (tabela as LinhaTabela).id,
        ordem: faixa.ordem,
        valor_de: faixa.valorDe,
        valor_ate: faixa.valorAte,
        aliquota_percentual: faixa.aliquotaPercentual,
        parcela_deduzir: faixa.parcelaDeduzir,
      }));
      const { data: faixas, error: erroFaixas } = await this.supabase.admin.from('tabelas_tributarias_faixas').insert(linhas).select(COLUNAS_FAIXA);
      if (erroFaixas) throw new InternalServerErrorException(`Falha ao criar faixas da tabela tributária: ${erroFaixas.message}`);
      faixasSalvas = (faixas as LinhaFaixa[]).map(mapearFaixa);
    }

    const tabelaLinha = tabela as LinhaTabela;
    return {
      id: tabelaLinha.id,
      empresaId: tabelaLinha.empresa_id,
      tipo: tabelaLinha.tipo,
      vigenciaInicio: tabelaLinha.vigencia_inicio,
      vigenciaFim: tabelaLinha.vigencia_fim,
      descricao: tabelaLinha.descricao,
      parametros: tabelaLinha.parametros ?? {},
      faixas: faixasSalvas,
    };
  }

  async encerrarVigencia(id: string, vigenciaFim: string): Promise<void> {
    const { error } = await this.supabase.admin.from('tabelas_tributarias').update({ vigencia_fim: vigenciaFim }).eq('id', id);
    if (error) throw new InternalServerErrorException(`Falha ao encerrar vigência da tabela tributária: ${error.message}`);
  }
}
