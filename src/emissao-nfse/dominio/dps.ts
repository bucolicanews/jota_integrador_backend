/**
 * DPS (Declaração de Prestação de Serviços) -- documento que o PRESTADOR monta e assina
 * pra gerar uma NFS-e Nacional. Inverso de `notas-servico/dominio/nota-servico.ts`
 * (`NotaServicoExtraida`, que é a NFS-e JÁ PROCESSADA de volta pelo ADN).
 *
 * Estrutura CONFIRMADA campo a campo contra o XSD oficial (baixado de gov.br/nfse/.../
 * documentacao-tecnica/documentacao-atual/esquemas-xsd-v1.01-20260209.zip em 2026-11-28 --
 * `DPS_v1.01.xsd`, `tiposComplexos_v1.01.xsd`, `tiposSimples_v1.01.xsd`). Isso substitui a
 * versão anterior deste arquivo, que tinha `valores.trib.tribMun.issqn.{pAliq,vISS}` --
 * esse grupo `issqn` NÃO EXISTE no XSD real; a estrutura correta é `tribMun` direto, e
 * `vISS` (valor do ISS devido) não é um campo da DPS -- o Sistema Nacional calcula.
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
    /**
     * infDPS/prest/regTrib -- OBRIGATÓRIO no XSD (TCRegTrib). opSimpNac é DERIVADO de
     * `empresas.regimeTributario` em `montar-xml-dps.ts` (não duplicar aqui); os outros 2
     * sub-campos vêm direto do cadastro da empresa (`empresas.regimeEspecialTributacao`/
     * `regimeApuracaoSimplesNacional`, ver dominio/empresa.ts).
     */
    regimeEspecialTributacao: string;
    regimeApuracaoSimplesNacional: string | null;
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
   * opcional) CONFIRMADO no XSD real (`TCSubstituicao`), posição antes de `prest` dentro
   * de `infDPS`.
   */
  substituicao?: {
    chaveNfseSubstituida: string;
    /** cMotivo (TSCodJustSubst) -- CONFIRMADO no XSD: 01 desenquadramento Simples, 02 enquadramento Simples, 03 inclusão retroativa imunidade/isenção, 04 exclusão retroativa, 05 rejeição pelo tomador/intermediário, 99 outros (exige xMotivo). */
    codigoMotivo: string;
    descricaoMotivo?: string;
  };
  servico: {
    /** serv/cServ/cTribNac -- código de tributação nacional (LC116), vem de empresa_servicos_fiscais. */
    codigoTributacaoNacional: string;
    /** serv/cServ/xDescServ. */
    descricao: string;
    /**
     * valores/trib/tribMun/pAliq -- CONFIRMADO opcional no XSD: só obrigatório informar se o
     * município de incidência NÃO é conveniado ao Sistema Nacional (aí a alíquota não está
     * parametrizada lá). Mantido aqui pra sempre enviar (simplificação de escopo: v1 não
     * distingue município conveniado vs não), mas não é mais usado pra calcular/transmitir
     * um `vISS` -- esse campo não existe na DPS.
     */
    aliquotaIss: number;
    valorServico: number;
    /**
     * valores/trib/tribMun/tribISSQN -- OBRIGATÓRIO no XSD (TSTribISSQN): 1=Operação
     * tributável, 2=Imunidade, 3=Exportação de serviço, 4=Não incidência. Default esperado
     * do chamador é '1' (caso comum); os outros 3 valores têm campos adicionais condicionais
     * (cPaisResult/tpImunidade) que v1 não modela ainda -- ver `tipoImunidadeIssqn` abaixo.
     */
    tribIssqn: '1' | '2' | '3' | '4';
    /** valores/trib/tribMun/tpImunidade -- só enviado quando tribIssqn='2' (TSTipoImunidadeISSQN, 0-5). */
    tipoImunidadeIssqn?: '0' | '1' | '2' | '3' | '4' | '5';
    /** valores/trib/tribMun/tpRetISSQN -- OBRIGATÓRIO no XSD (TSTipoRetISSQN): 1=Não retido, 2=Retido pelo tomador, 3=Retido pelo intermediário. */
    tipoRetencaoIssqn: '1' | '2' | '3';
  };
}

export interface DpsMontado {
  /** infDPS/@Id -- chave própria do DPS (diferente da chave da NFS-e definitiva, que só existe depois do ADN processar). */
  idDps: string;
  xml: string;
}
