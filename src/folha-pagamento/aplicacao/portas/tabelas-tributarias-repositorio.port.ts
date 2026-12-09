import { FaixaTributaria } from '../../dominio/faixa-tributaria';

export type TipoTabelaTributaria = 'inss' | 'irrf' | 'fgts' | 'inss_patronal';

export interface TabelaTributariaVigente {
  id: string;
  parametros: Record<string, number>;
  faixas: FaixaTributaria[];
}

/**
 * Lê `tabelas_tributarias`/`tabelas_tributarias_faixas` (já seedadas pra 2026, ver
 * `20261116000001_tabelas_tributarias_folha.sql`). Novo -- projeto não tinha abstração pra
 * isso ainda, só a query inline em `ImportarRemuneracaoEsocialUseCase.calcularFgts`, que
 * fica intocada.
 */
export interface TabelasTributariasRepositorioPort {
  /** Tenta o override da empresa primeiro, cai pra global (`empresa_id is null`) se não achar.
   * `null` quando não há tabela vigente pra essa competência nem override nem global --
   * caller decide se bloqueia ou trata como 0 (depende do tipo). */
  obterVigente(tipo: TipoTabelaTributaria, competencia: string, empresaId: string): Promise<TabelaTributariaVigente | null>;
}

export const TABELAS_TRIBUTARIAS_REPOSITORIO = Symbol('TABELAS_TRIBUTARIAS_REPOSITORIO');
