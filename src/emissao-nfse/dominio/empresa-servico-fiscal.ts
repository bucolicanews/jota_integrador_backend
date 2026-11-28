/**
 * Catálogo de serviços que a empresa presta, pro módulo de EMISSÃO de NFS-e (não confundir
 * com notas-servico/dominio/nota-servico.ts, que é NFS-e já processada de TERCEIRO). Cada
 * código de tributação nacional (cTribNac/LC116) tem alíquota de ISS própria -- por isso
 * catálogo, não 1 campo único na empresa.
 */
export interface EmpresaServicoFiscal {
  id: string;
  empresaId: string;
  /** DPS/infDPS/serv/cServ/cTribNac -- CONFIRMADO contra o XSD oficial (TSCodTribNac, 6 dígitos: 2 item LC116 + 2 subitem + 2 desdobro nacional). */
  codigoTributacaoNacional: string;
  descricao: string;
  aliquotaIss: number;
  /** DPS/infDPS/valores/trib/tribMun/tribISSQN (TSTribISSQN, OBRIGATÓRIO) -- 1=tributável, 2=imunidade, 3=exportação de serviço, 4=não incidência. Default '1' (caso comum). */
  tribIssqn: '1' | '2' | '3' | '4';
  /** DPS/infDPS/valores/trib/tribMun/tpImunidade (TSTipoImunidadeISSQN) -- só tem efeito quando tribIssqn='2'. */
  tipoImunidadeIssqn: '0' | '1' | '2' | '3' | '4' | '5' | null;
  /** DPS/infDPS/valores/trib/tribMun/tpRetISSQN (TSTipoRetISSQN, OBRIGATÓRIO) -- 1=não retido, 2=retido pelo tomador, 3=retido pelo intermediário. Default '1'. */
  tipoRetencaoIssqn: '1' | '2' | '3';
  ativo: boolean;
  criadoEm: string;
}

export interface DadosNovoServicoFiscal {
  empresaId: string;
  codigoTributacaoNacional: string;
  descricao: string;
  aliquotaIss: number;
  tribIssqn: '1' | '2' | '3' | '4';
  tipoImunidadeIssqn: '0' | '1' | '2' | '3' | '4' | '5' | null;
  tipoRetencaoIssqn: '1' | '2' | '3';
}
