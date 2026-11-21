/**
 * DPS (Declaração de Prestação de Serviços) -- documento que o PRESTADOR monta e assina
 * pra gerar uma NFS-e Nacional. Inverso de `notas-servico/dominio/nota-servico.ts`
 * (`NotaServicoExtraida`, que é a NFS-e JÁ PROCESSADA de volta pelo ADN).
 *
 * Nomes de tag CONFIRMADOS contra `parser-xml-nfse.ts` (que por sua vez foi confirmado
 * contra `internal/domain/models/models.go` do gerador DANFSe oficial da RFB, 2026-11-20):
 * CNPJ/CPF, xNome, cTribNac, xDescServ, dhEmi. Campos de `valores` do GRUPO DE ENVIO (DPS)
 * NÃO estão confirmados tag a tag contra o XSD oficial (NFSe-ESQUEMAS_XSD-v1.01-20260209.zip,
 * ANEXO_I-SEFIN_ADN-DPS_NFSe-SNNFSe-v1.01-20260209.xlsx, gov.br/nfse/.../documentacao-atual)
 * -- `parser-xml-nfse.ts` lê `valores` de dentro de `infNFSe` (NFS-e já processada), não de
 * dentro do `DPS/infDPS` de envio, que pode ter sub-tags diferentes (ex: vServPrest, pAliq).
 * NUNCA transmitir contra produção real sem validar o XML montado aqui contra o XSD baixado.
 */
export interface DadosEmissaoDps {
  empresaId: string;
  serie: string;
  /** Reservado via RPC obter_proximo_numero_rps (Fase 2) -- nunca gerado aqui. */
  numeroDps: number;
  /** '1' = produção, '2' = homologação -- infDPS/tpAmb. */
  tpAmb: '1' | '2';
  /** infDPS/dCompet (AAAA-MM-DD) -- competência do serviço, pode diferir da data de emissão. */
  dataCompetencia: string;
  prestador: {
    cnpj: string | null;
    cpf: string | null;
    inscricaoMunicipal: string;
    codigoMunicipio: string;
  };
  tomador: {
    cnpj: string | null;
    cpf: string | null;
    nome: string | null;
  };
  /**
   * CONFIRMADO contra o manual oficial "Manual dos Contribuintes - Emissor Público Nacional"
   * (gov.br/nfse, 2026-11-21): enviar um DPS com `chSubstda` = chave de uma NFS-e já gerada
   * faz a Sefin Nacional gerar automaticamente um Evento de Cancelamento por Substituição na
   * nota antiga e vincular as duas -- NUNCA mandar um evento de cancelamento manual antes
   * (isso é feito pelo próprio ADN). Campo `infDPS/subst` (`chSubstda`+`cMotivo`+`xMotivo`
   * opcional), posição confirmada por 2 fontes convergentes (focusnfe, buscadorncm) -- antes
   * de `prest` dentro de `infDPS`.
   */
  substituicao?: {
    chaveNfseSubstituida: string;
    /** cMotivo -- catálogo confirmado: 01 desenquadramento Simples, 02 enquadramento Simples, 03 inclusão retroativa imunidade/isenção, 04 exclusão retroativa, 05 rejeição pelo tomador/intermediário, 99 outros (exige xMotivo). */
    codigoMotivo: string;
    descricaoMotivo?: string;
  };
  servico: {
    /** serv/cServ/cTribNac -- código de tributação nacional (LC116), vem de empresa_servicos_fiscais. */
    codigoTributacaoNacional: string;
    /** serv/cServ/xDescServ. */
    descricao: string;
    aliquotaIss: number;
    valorServico: number;
  };
}

export interface DpsMontado {
  /** infDPS/@Id -- chave própria do DPS (diferente da chave da NFS-e definitiva, que só existe depois do ADN processar). */
  idDps: string;
  xml: string;
}
