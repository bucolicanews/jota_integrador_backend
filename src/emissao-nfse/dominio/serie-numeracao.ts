export interface SerieNumeracao {
  id: string;
  empresaId: string;
  serie: string;
  proximoNumero: number;
  ativo: boolean;
  criadoEm: string;
}

export interface DadosNovaSerie {
  empresaId: string;
  serie: string;
}
