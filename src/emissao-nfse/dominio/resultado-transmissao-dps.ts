export interface ErroTransmissaoDps {
  codigo: string;
  descricao: string;
  complemento?: string;
}

export interface ResultadoTransmissaoDps {
  sucesso: boolean;
  /** XML da NFS-e definitiva, já descompactado -- só presente quando sucesso=true. */
  nfseXml?: string;
  erros?: ErroTransmissaoDps[];
}
