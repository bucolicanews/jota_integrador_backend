export type IndicadorAtividadeEfdIcmsIpi = '0' | '1';
export type IndicadorPerfilEfdIcmsIpi = 'A' | 'B' | 'C';

export interface ConfiguracaoEfdIcmsIpi {
  empresaId: string;
  uf: string | null;
  inscricaoEstadual: string | null;
  indicadorAtividade: IndicadorAtividadeEfdIcmsIpi;
  indicadorPerfil: IndicadorPerfilEfdIcmsIpi;
  /** Registro 0000 campo COD_VER -- muda conforme a Tabela de Versão do Leiaute vigente, nunca inferido automaticamente. */
  codVersaoLeiaute: string;
}

export interface DadosSalvarConfiguracaoEfdIcmsIpi {
  empresaId: string;
  uf: string | null;
  inscricaoEstadual: string | null;
  indicadorAtividade: IndicadorAtividadeEfdIcmsIpi;
  indicadorPerfil: IndicadorPerfilEfdIcmsIpi;
  codVersaoLeiaute: string;
  atualizadoPor: string;
}

export interface EfdIcmsIpiRepositorioPort {
  buscarConfiguracao(empresaId: string): Promise<ConfiguracaoEfdIcmsIpi | null>;
  salvarConfiguracao(dados: DadosSalvarConfiguracaoEfdIcmsIpi): Promise<void>;
}

export const EFD_ICMS_IPI_REPOSITORIO = Symbol('EFD_ICMS_IPI_REPOSITORIO');
