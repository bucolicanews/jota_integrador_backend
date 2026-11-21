/**
 * Catálogo de serviços que a empresa presta, pro módulo de EMISSÃO de NFS-e (não confundir
 * com notas-servico/dominio/nota-servico.ts, que é NFS-e já processada de TERCEIRO). Cada
 * código de tributação nacional (cTribNac/LC116) tem alíquota de ISS própria -- por isso
 * catálogo, não 1 campo único na empresa.
 */
export interface EmpresaServicoFiscal {
  id: string;
  empresaId: string;
  /** DPS/infDPS/serv/cServ/cTribNac -- confirmar formato exato contra doc oficial RFB/ADN antes de montar o DPS de envio (Fase 4). */
  codigoTributacaoNacional: string;
  descricao: string;
  aliquotaIss: number;
  ativo: boolean;
  criadoEm: string;
}

export interface DadosNovoServicoFiscal {
  empresaId: string;
  codigoTributacaoNacional: string;
  descricao: string;
  aliquotaIss: number;
}
