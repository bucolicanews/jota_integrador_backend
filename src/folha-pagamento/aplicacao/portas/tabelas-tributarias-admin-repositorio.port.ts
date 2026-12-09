import { FaixaTributaria } from '../../dominio/faixa-tributaria';
import { TipoTabelaTributaria } from './tabelas-tributarias-repositorio.port';

export interface TabelaTributariaAdmin {
  id: string;
  empresaId: string | null;
  tipo: TipoTabelaTributaria;
  vigenciaInicio: string;
  vigenciaFim: string | null;
  descricao: string | null;
  parametros: Record<string, number>;
  faixas: FaixaTributaria[];
}

export interface DadosNovaTabelaTributaria {
  empresaId: string | null;
  tipo: TipoTabelaTributaria;
  vigenciaInicio: string;
  descricao: string | null;
  parametros: Record<string, number>;
  faixas: FaixaTributaria[];
}

/**
 * CRUD administrativo de `tabelas_tributarias`/`tabelas_tributarias_faixas` -- usado por 2
 * controllers (admin global, `empresaId=null`, e empresa-scoped, `empresaId=<path>` pra
 * override), mesma lógica de persistência pros 2 casos. Separado de
 * `TabelasTributariasRepositorioPort` (só leitura, usado pelo cálculo da folha) porque os
 * usos/permissões são bem diferentes.
 */
export interface TabelasTributariasAdminRepositorioPort {
  /** `empresaId=null` lista só as globais; `empresaId=<id>` lista só o override dessa empresa. */
  listarTodas(empresaId: string | null, tipo?: TipoTabelaTributaria): Promise<TabelaTributariaAdmin[]>;
  /** Cria a tabela + as faixas (se houver) numa só operação. Nunca edita uma vigência existente -- mudança de valor é sempre nova vigência + encerrar a anterior. */
  criar(dados: DadosNovaTabelaTributaria): Promise<TabelaTributariaAdmin>;
  encerrarVigencia(id: string, vigenciaFim: string): Promise<void>;
}

export const TABELAS_TRIBUTARIAS_ADMIN_REPOSITORIO = Symbol('TABELAS_TRIBUTARIAS_ADMIN_REPOSITORIO');
