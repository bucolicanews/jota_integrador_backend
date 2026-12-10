import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';
import {
  TabelasTributariasRepositorioPort,
  TabelaTributariaVigente,
  TipoTabelaTributaria,
} from '../aplicacao/portas/tabelas-tributarias-repositorio.port';

interface LinhaTabelaVigente {
  id: string;
  parametros: Record<string, number> | null;
}

interface LinhaFaixaVigente {
  ordem: number;
  valor_de: number;
  valor_ate: number | null;
  aliquota_percentual: number;
  parcela_deduzir: number;
}

function mapearTabelaVigente(tabela: LinhaTabelaVigente, faixas: LinhaFaixaVigente[]): TabelaTributariaVigente {
  return {
    id: tabela.id,
    parametros: tabela.parametros ?? {},
    faixas: faixas.map((f) => ({
      ordem: f.ordem,
      valorDe: f.valor_de,
      valorAte: f.valor_ate,
      aliquotaPercentual: f.aliquota_percentual,
      parcelaDeduzir: f.parcela_deduzir,
    })),
  };
}

/** Mesmo padrão de busca por vigência de `ImportarRemuneracaoEsocialUseCase.calcularFgts` (src/esocial), que fica intocado -- essa é a abstração nova que os casos de uso do módulo folha-pagamento usam. */
@Injectable()
export class TabelasTributariasRepositorioSupabase implements TabelasTributariasRepositorioPort {
  constructor(private readonly supabase: SupabaseService) {}

  async obterVigente(tipo: TipoTabelaTributaria, competencia: string, empresaId: string): Promise<TabelaTributariaVigente | null> {
    const dataCompetencia = `${competencia}-01`;
    const base = () =>
      this.supabase.admin
        .from('tabelas_tributarias')
        .select('id, parametros')
        .eq('tipo', tipo)
        .lte('vigencia_inicio', dataCompetencia)
        .or(`vigencia_fim.is.null,vigencia_fim.gte.${dataCompetencia}`)
        .order('vigencia_inicio', { ascending: false })
        .limit(1);

    const { data: tabelaEmpresa, error: erroEmpresa } = await base().eq('empresa_id', empresaId).maybeSingle();
    if (erroEmpresa) throw new InternalServerErrorException(`Falha ao buscar tabela tributária "${tipo}" (override empresa): ${erroEmpresa.message}`);

    const { data: tabelaGlobal, error: erroGlobal } = tabelaEmpresa ? { data: null, error: null } : await base().is('empresa_id', null).maybeSingle();
    if (erroGlobal) throw new InternalServerErrorException(`Falha ao buscar tabela tributária "${tipo}" (global): ${erroGlobal.message}`);

    const tabela = tabelaEmpresa ?? tabelaGlobal;
    if (!tabela) return null;

    const { data: faixas, error: erroFaixas } = await this.supabase.admin
      .from('tabelas_tributarias_faixas')
      .select('ordem, valor_de, valor_ate, aliquota_percentual, parcela_deduzir')
      .eq('tabela_id', tabela.id)
      .order('ordem');

    if (erroFaixas) throw new InternalServerErrorException(`Falha ao buscar faixas da tabela tributária "${tipo}": ${erroFaixas.message}`);

    return mapearTabelaVigente(tabela, faixas ?? []);
  }
}
