export interface EstadoDistribuicaoDfe {
  empresaId: string;
  ultNsu: string;
  maxNsu: string;
  ultimaConsultaEm: string | null;
  bloqueadoAte: string | null;
}

export interface DistribuicaoDfeEstadoRepositorioPort {
  obter(empresaId: string): Promise<EstadoDistribuicaoDfe | null>;
  /** Lock otimista (reservar_sincronizacao_distribuicao_dfe) -- null = já em andamento ou ainda dentro da janela de espera 137/656, caller deve pular silenciosamente, nunca tratar como erro. */
  reservarParaSincronizacao(empresaId: string, margemSegundos: number): Promise<EstadoDistribuicaoDfe | null>;
  /** Só chamado no ramo cStat=138 -- salva o novo ponteiro NSU, nunca junto com o bloqueio final (ver SincronizarDistribuicaoDfeEmpresaUseCase). */
  registrarLoteProcessado(empresaId: string, ultNsu: string, maxNsu: string): Promise<void>;
  /** Janela real de espera da SEFAZ (137/138-esgotado/656) OU o próprio lock de concorrência (reservarParaSincronizacao) -- sempre escrito no `finally` do caso de uso, nunca pulado. */
  definirBloqueio(empresaId: string, ate: Date): Promise<void>;
}

export const DISTRIBUICAO_DFE_ESTADO_REPOSITORIO = Symbol('DISTRIBUICAO_DFE_ESTADO_REPOSITORIO');
