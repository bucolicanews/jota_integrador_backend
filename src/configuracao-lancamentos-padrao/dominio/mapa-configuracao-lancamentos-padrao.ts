import { ModeloPlanoContas } from '../../plano-de-contas/dominio/modelos-plano-contas';

export interface ConfiguracaoPadraoDas {
  contaDebitoCodigo: string;
  contaCreditoCodigo: string;
}

export interface ConfiguracaoPadraoNotasFiscais {
  contaPatrimonialEntradaCodigo: string;
  contaResultadoEntradaCodigo: string;
  contaPatrimonialSaidaCodigo: string;
  contaResultadoSaidaCodigo: string;
  contaImpostosRecuperarCodigo?: string;
  // Conta de recebimento à vista -- NFCe de saída paga 100% em dinheiro (tPag=01). Mesma
  // preferência banco->caixa do bloco nfse.
  contaBancoCodigo?: string;
  contaCaixaCodigo?: string;
}

export interface ConfiguracaoPadraoCfop {
  cfop: string;
  contaDebitoCodigo: string;
}

export interface ConfiguracaoPadraoNfse {
  contaAtivoCodigo: string;
  contaReceitaCodigo: string;
  // Conta de recebimento à vista (Débito Caixa/Banco, Crédito Receita) -- opcional, igual
  // ao campo manual na tela. Preferência: banco antes de caixa (recebimento de serviço
  // tipicamente cai em conta bancária/PIX); se o modelo não tiver um código óbvio pra
  // nenhum dos dois, o usecase resolve ambos como undefined e o campo fica null (manual).
  contaBancoCodigo?: string;
  contaCaixaCodigo?: string;
}

export interface ConfiguracaoPadraoFolha {
  contaDespesaSalarioCodigo: string;
  contaPassivoSalarioAPagarCodigo: string;
  contaDespesaInssCodigo: string;
  contaPassivoInssCodigo: string;
  contaDespesaIrrfCodigo?: string;
  contaPassivoIrrfCodigo?: string;
  contaDespesaFgtsCodigo?: string;
  contaPassivoFgtsCodigo?: string;
  contaDespesaInssPatronalCodigo?: string;
  contaPassivoInssPatronalCodigo?: string;
}

/** `esocial-repositorio.port.ts` exige salário/pró-labore/INSS/passivos como campo
 * obrigatório (não nullable) -- por isso este bloco é opcional NO MAPA (modelo pode não
 * ter um padrão) em vez de ter campos opcionais dentro dele: ou o modelo tem conta pra
 * TODOS os campos exigidos, ou o usecase pula o eSocial inteiro pra esse modelo. */
export interface ConfiguracaoPadraoEsocial {
  contaDespesaSalarioCodigo: string;
  contaDespesaProLaboreCodigo: string;
  contaDespesaInssCodigo: string;
  contaPassivoInssCodigo: string;
  contaPassivoSalarioAPagarCodigo: string;
  contaPassivoProLaboreAPagarCodigo: string;
  contaDespesaFgtsCodigo?: string;
  contaPassivoFgtsCodigo?: string;
}

export interface ConfiguracaoPadraoContratos {
  contaPatrimonialReceberCodigo: string;
  contaResultadoReceitaCodigo: string;
  contaPatrimonialPagarCodigo: string;
  contaResultadoDespesaCodigo: string;
}

/** Cada bloco é opcional -- um modelo sem conta-padrão óbvia pra aquele lançamento
 * (ex: CFOP no modelo "servico", eSocial no "terceiro_setor") simplesmente não entra
 * no mapa, e `AplicarConfiguracaoLancamentosPadraoUseCase` pula aquele bloco pra essa
 * empresa (fica manual, igual hoje). */
export interface ConfiguracaoLancamentosPadrao {
  das?: ConfiguracaoPadraoDas;
  notasFiscais?: ConfiguracaoPadraoNotasFiscais;
  cfops?: ConfiguracaoPadraoCfop[];
  nfse?: ConfiguracaoPadraoNfse;
  folha?: ConfiguracaoPadraoFolha;
  esocial?: ConfiguracaoPadraoEsocial;
  contratos?: ConfiguracaoPadraoContratos;
}

const FOLHA_PADRAO_6_1: ConfiguracaoPadraoFolha = {
  contaDespesaSalarioCodigo: '6.1.01.001',
  contaPassivoSalarioAPagarCodigo: '2.1.02.001',
  contaDespesaInssCodigo: '6.1.02.001',
  contaPassivoInssCodigo: '2.1.03.001',
  contaDespesaIrrfCodigo: '6.1.07.001',
  contaPassivoIrrfCodigo: '2.1.03.003',
  contaDespesaFgtsCodigo: '6.1.05.001',
  contaPassivoFgtsCodigo: '2.1.03.002',
  contaDespesaInssPatronalCodigo: '6.1.06.001',
  contaPassivoInssPatronalCodigo: '2.1.03.004',
};

const ESOCIAL_PADRAO_6_1: ConfiguracaoPadraoEsocial = {
  contaDespesaSalarioCodigo: '6.1.01.001',
  contaDespesaProLaboreCodigo: '6.1.04.001',
  contaDespesaInssCodigo: '6.1.02.001',
  contaPassivoInssCodigo: '2.1.03.001',
  contaPassivoSalarioAPagarCodigo: '2.1.02.001',
  contaPassivoProLaboreAPagarCodigo: '2.1.02.002',
  contaDespesaFgtsCodigo: '6.1.05.001',
  contaPassivoFgtsCodigo: '2.1.03.002',
};

const DAS_PADRAO: ConfiguracaoPadraoDas = {
  contaDebitoCodigo: '6.5.02.001',
  contaCreditoCodigo: '2.1.04.002',
};

const CONTRATOS_LADO_DEVEDOR_COMUM = {
  contaPatrimonialPagarCodigo: '2.1.01.001',
};

export const CONFIGURACAO_LANCAMENTOS_PADRAO: Record<ModeloPlanoContas, ConfiguracaoLancamentosPadrao> = {
  comercio: {
    das: DAS_PADRAO,
    notasFiscais: {
      contaPatrimonialEntradaCodigo: '2.1.01.001',
      contaResultadoEntradaCodigo: '5.1.01.001',
      contaPatrimonialSaidaCodigo: '1.1.04.001',
      contaResultadoSaidaCodigo: '4.1.01.001',
      contaImpostosRecuperarCodigo: '1.1.08.002',
      contaBancoCodigo: '1.1.02.001',
      contaCaixaCodigo: '1.1.01.001',
    },
    cfops: [
      { cfop: '1102', contaDebitoCodigo: '1.1.06.001' },
      { cfop: '2102', contaDebitoCodigo: '1.1.06.001' },
    ],
    folha: FOLHA_PADRAO_6_1,
    esocial: ESOCIAL_PADRAO_6_1,
    contratos: {
      contaPatrimonialReceberCodigo: '1.1.04.001',
      contaResultadoReceitaCodigo: '4.1.01.001',
      ...CONTRATOS_LADO_DEVEDOR_COMUM,
      contaResultadoDespesaCodigo: '6.2.07.001',
    },
  },

  servico: {
    das: DAS_PADRAO,
    notasFiscais: {
      contaPatrimonialEntradaCodigo: '2.1.01.001',
      contaResultadoEntradaCodigo: '5.1.01.001',
      contaPatrimonialSaidaCodigo: '1.1.04.001',
      contaResultadoSaidaCodigo: '4.1.01.001',
      contaImpostosRecuperarCodigo: '1.1.06.002',
      contaBancoCodigo: '1.1.02.001',
      contaCaixaCodigo: '1.1.01.001',
    },
    // Sem conta de estoque no modelo -- nenhum CFOP padrão óbvio, fica manual.
    nfse: {
      contaAtivoCodigo: '1.1.04.001',
      contaReceitaCodigo: '4.1.01.001',
      contaBancoCodigo: '1.1.02.001',
      contaCaixaCodigo: '1.1.01.001',
    },
    folha: FOLHA_PADRAO_6_1,
    esocial: ESOCIAL_PADRAO_6_1,
    contratos: {
      contaPatrimonialReceberCodigo: '1.1.04.001',
      contaResultadoReceitaCodigo: '4.1.01.001',
      ...CONTRATOS_LADO_DEVEDOR_COMUM,
      contaResultadoDespesaCodigo: '6.2.07.001',
    },
  },

  misto: {
    das: DAS_PADRAO,
    notasFiscais: {
      contaPatrimonialEntradaCodigo: '2.1.01.001',
      contaResultadoEntradaCodigo: '5.1.01.001',
      contaPatrimonialSaidaCodigo: '1.1.04.001',
      contaResultadoSaidaCodigo: '4.1.01.001',
      contaImpostosRecuperarCodigo: '1.1.09.002',
      contaBancoCodigo: '1.1.02.001',
      contaCaixaCodigo: '1.1.01.001',
    },
    cfops: [
      { cfop: '1102', contaDebitoCodigo: '1.1.07.001' },
      { cfop: '2102', contaDebitoCodigo: '1.1.07.001' },
    ],
    nfse: {
      contaAtivoCodigo: '1.1.05.001',
      contaReceitaCodigo: '4.1.02.001',
      contaBancoCodigo: '1.1.02.001',
      contaCaixaCodigo: '1.1.01.001',
    },
    folha: FOLHA_PADRAO_6_1,
    esocial: ESOCIAL_PADRAO_6_1,
    contratos: {
      contaPatrimonialReceberCodigo: '1.1.05.001',
      contaResultadoReceitaCodigo: '4.1.02.001',
      ...CONTRATOS_LADO_DEVEDOR_COMUM,
      contaResultadoDespesaCodigo: '6.2.08.001',
    },
  },

  // Sem pró-labore na folha (associação) -- eSocial fica sem padrão (campo obrigatório
  // no DTO sem conta óbvia pra apontar). DAS no grupo 6.6/2.1.04 (não 6.5/6.1 dos outros).
  terceiro_setor: {
    das: {
      contaDebitoCodigo: '6.6.03.001',
      contaCreditoCodigo: '2.1.04.002',
    },
    notasFiscais: {
      contaPatrimonialEntradaCodigo: '2.1.01.001',
      contaResultadoEntradaCodigo: '5.1.01.001',
      contaPatrimonialSaidaCodigo: '1.1.06.001',
      contaResultadoSaidaCodigo: '4.2.03.001',
      contaImpostosRecuperarCodigo: '1.1.09.002',
      contaBancoCodigo: '1.1.02.001',
      contaCaixaCodigo: '1.1.01.001',
    },
    cfops: [
      { cfop: '1102', contaDebitoCodigo: '1.1.07.001' },
      { cfop: '2102', contaDebitoCodigo: '1.1.07.001' },
    ],
    nfse: {
      contaAtivoCodigo: '1.1.06.001',
      contaReceitaCodigo: '4.2.04.001',
      contaBancoCodigo: '1.1.02.001',
      contaCaixaCodigo: '1.1.01.001',
    },
    folha: {
      contaDespesaSalarioCodigo: '6.2.01.001',
      contaPassivoSalarioAPagarCodigo: '2.1.02.001',
      contaDespesaInssCodigo: '6.2.02.001',
      contaPassivoInssCodigo: '2.1.03.001',
      contaDespesaIrrfCodigo: '6.2.06.001',
      contaPassivoIrrfCodigo: '2.1.03.003',
      contaDespesaFgtsCodigo: '6.2.04.001',
      contaPassivoFgtsCodigo: '2.1.03.002',
      contaDespesaInssPatronalCodigo: '6.2.05.001',
      contaPassivoInssPatronalCodigo: '2.1.03.004',
    },
    contratos: {
      contaPatrimonialReceberCodigo: '1.1.06.001',
      contaResultadoReceitaCodigo: '4.2.04.001',
      contaPatrimonialPagarCodigo: '2.1.01.001',
      contaResultadoDespesaCodigo: '6.3.06.001',
    },
  },

  // CFOP de compra de matéria-prima é 1101/2101 (industrialização), não 1102/2102
  // (comercialização, usado nos outros modelos) -- fábrica não revende mercadoria pronta.
  fabrica: {
    das: DAS_PADRAO,
    notasFiscais: {
      contaPatrimonialEntradaCodigo: '2.1.01.001',
      contaResultadoEntradaCodigo: '5.1.01.001',
      contaPatrimonialSaidaCodigo: '1.1.04.001',
      contaResultadoSaidaCodigo: '4.1.01.001',
      contaImpostosRecuperarCodigo: '1.1.11.002',
      contaBancoCodigo: '1.1.02.001',
      contaCaixaCodigo: '1.1.01.001',
    },
    cfops: [
      { cfop: '1101', contaDebitoCodigo: '1.1.06.001' },
      { cfop: '2101', contaDebitoCodigo: '1.1.06.001' },
    ],
    folha: FOLHA_PADRAO_6_1,
    esocial: ESOCIAL_PADRAO_6_1,
    contratos: {
      contaPatrimonialReceberCodigo: '1.1.04.001',
      contaResultadoReceitaCodigo: '4.1.01.001',
      ...CONTRATOS_LADO_DEVEDOR_COMUM,
      contaResultadoDespesaCodigo: '6.2.07.001',
    },
  },
};
