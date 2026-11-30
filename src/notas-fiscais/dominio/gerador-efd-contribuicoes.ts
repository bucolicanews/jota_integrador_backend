/**
 * Gerador do arquivo EFD Contribuições (SPED PIS/COFINS) -- layout confirmado contra o Guia
 * Prático EFD Contribuições v1.35 (PDF oficial gov.br/sped, NT 011/2026 confirma sem mudança
 * de leiaute em 2026). Escopo desta versão (decisão explícita, ver plano da sessão
 * 2026-11-30): só regime CUMULATIVO (Lucro Presumido, sem crédito de compra -- M100/M105/
 * M500/M505 nunca emitidos, bloqueado em GerarEfdContribuicoesUseCase); Bloco C via
 * C100/C170 por documento+item (não a consolidação C180/C190); Blocos A/D/F/I/P/1 sempre
 * vazios (empresa comercial simples, sem serviço/transporte/CPRB/saldo extemporâneo).
 *
 * Simplificações desta versão (nunca escondidas -- toda função que simplifica documenta o
 * campo deixado em branco/zero, e GerarEfdContribuicoesUseCase acumula isso no array
 * `avisos` devolvido junto com o arquivo):
 * - VL_BC_ICMS (C100/C170): não existe coluna de base de cálculo ICMS separada do valor do
 *   imposto em notas_fiscais_itens -- fica 0.
 * - UNID (C170): unidade do item não é capturada pelo parser hoje -- fica em branco.
 * - COD_PART (C100), COD_ITEM (0200, cadastro de produto) e COD_CTA (C170): cadastros
 *   auxiliares (0150 participantes, 0200 produtos) não implementados -- COD_PART fica em
 *   branco, COD_ITEM usa o código do produto bruto da nota (sem garantia de existir em 0200,
 *   que nem é gerado), COD_CTA fica em branco.
 * - COD_SIT (C100): sempre "00" (regular) -- cancelamento de NFe/NFCe não é modelado em
 *   `notas_fiscais.status` hoje (só capturada/aprovada/rejeitada).
 * - Exclusões da base de cálculo de PIS/COFINS (devolução, cancelamento, IPI destacado):
 *   não deduzidas -- base = receita bruta das notas de saída aprovadas, sem ajuste.
 */

const DELIMITADOR = '|';
const QUEBRA_LINHA = '\r\n';

export const ALIQUOTA_PIS_CUMULATIVO = 0.65;
export const ALIQUOTA_COFINS_CUMULATIVO = 3.0;

/** Tabela 4.3.5 (Código de Receita/Benefício Fiscal) -- só alíquota básica implementada nesta versão (regime cumulativo, sem benefício/alíquota diferenciada). */
const COD_CONT_CUMULATIVO_ALIQUOTA_BASICA = '51';

export function somenteDigitos(valor: string | null | undefined): string {
  return (valor ?? '').replace(/\D/g, '');
}

export function formatarDataEfd(iso: string): string {
  const [ano, mes, dia] = iso.slice(0, 10).split('-');
  return `${dia}${mes}${ano}`;
}

export function formatarValorEfd(valor: number): string {
  return valor.toFixed(2).replace('.', ',');
}

function formatarAliquotaEfd(valor: number): string {
  return valor.toFixed(2).replace('.', ',');
}

function montarLinha(campos: Array<string | number | null | undefined>): string {
  const corpo = campos.map((c) => (c === null || c === undefined ? '' : String(c))).join(DELIMITADOR);
  return `${DELIMITADOR}${corpo}${DELIMITADOR}${QUEBRA_LINHA}`;
}

export interface DadosEmpresaEfd {
  razaoSocial: string;
  cnpj: string;
  codigoMunicipio: string | null;
  inscricaoMunicipal: string | null;
}

export interface DadosConfigEfd {
  uf: string | null;
  inscricaoEstadual: string | null;
  indicadorAtividade: string;
  regimeApuracao: 'cumulativo' | 'nao_cumulativo';
  contabilistaNome: string | null;
  contabilistaCpf: string | null;
  contabilistaCrc: string | null;
  codVersaoLeiaute: string;
}

export interface DadosItemEfd {
  numeroItem: number;
  codigoProduto: string | null;
  descricao: string;
  quantidade: number;
  valorTotal: number;
  cfop: string;
  cstIcms: string | null;
  valorIcms: number;
  valorIcmsSt: number;
  valorIpi: number;
  cstPis: string | null;
  valorPis: number;
  cstCofins: string | null;
  valorCofins: number;
}

export interface DadosNotaEfd {
  direcao: 'entrada' | 'saida';
  modelo: string;
  numero: string;
  serie: string;
  chaveAcesso: string;
  dataEmissao: string;
  valorTotal: number;
  itens: DadosItemEfd[];
}

/** Acumula linhas + contagem por tipo de registro (pro Bloco 9) conforme vai montando o
 * arquivo -- um método por bloco, chamados na ordem 0→A→C→D→F→I→M→P→1→9 por
 * GerarEfdContribuicoesUseCase. */
export class GeradorEfdContribuicoes {
  private linhas: string[] = [];
  private contagemPorRegistro = new Map<string, number>();

  private adicionar(reg: string, campos: Array<string | number | null | undefined>): void {
    this.linhas.push(montarLinha([reg, ...campos]));
    this.contagemPorRegistro.set(reg, (this.contagemPorRegistro.get(reg) ?? 0) + 1);
  }

  private fecharBloco(regFechamento: string, indiceInicio: number): void {
    const qtd = this.linhas.length - indiceInicio + 1;
    this.adicionar(regFechamento, [qtd]);
  }

  /** Bloco A/D/F/I/P/1 -- sempre vazio nesta versão (empresa comercial simples). `prefixo` é
   * o código do bloco ("A","D","F","I","P","1") -- abertura é `${prefixo}001`, fechamento `${prefixo}990`. */
  blocoVazio(prefixo: string): void {
    const inicio = this.linhas.length;
    this.adicionar(`${prefixo}001`, ['1']);
    this.fecharBloco(`${prefixo}990`, inicio);
  }

  bloco0(empresa: DadosEmpresaEfd, config: DadosConfigEfd, dataInicio: string, dataFim: string): void {
    const inicio = this.linhas.length;
    this.adicionar('0000', [
      config.codVersaoLeiaute,
      '0', // TIPO_ESCRIT -- 0=original, nunca retificadora nesta versão
      '0', // IND_SIT_ESP -- 0=situação normal (abertura)
      '', // NUM_REC_ANTERIOR -- só pra retificadora
      formatarDataEfd(dataInicio),
      formatarDataEfd(dataFim),
      empresa.razaoSocial,
      somenteDigitos(empresa.cnpj),
      config.uf ?? '',
      empresa.codigoMunicipio ?? '',
      '', // SUFRAMA
      '00', // IND_NAT_PJ -- 00=PJ em geral
      config.indicadorAtividade,
    ]);

    this.adicionar('0001', ['0']); // bloco 0 sempre tem 0110+0140, nunca "sem dados"

    if (config.contabilistaNome) {
      this.adicionar('0100', [
        config.contabilistaNome,
        somenteDigitos(config.contabilistaCpf),
        config.contabilistaCrc ?? '',
        '', // CNPJ do escritório de contabilidade -- não modelado
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
      ]);
    }

    const codIncTrib = config.regimeApuracao === 'cumulativo' ? '2' : '1';
    this.adicionar('0110', [
      codIncTrib,
      '', // IND_APRO_CRED -- só se COD_INC_TRIB=1 ou 3, não aplicável no cumulativo
      '1', // COD_TIPO_CONT -- alíquota básica exclusivamente
      '9', // IND_REG_CUM -- 9=regime de competência detalhado (Blocos A/C/D/F), reflete o C100/C170 desta versão
    ]);

    this.adicionar('0140', [
      '0001', // COD_EST -- único estabelecimento (matriz), plataforma não modela filial
      empresa.razaoSocial,
      somenteDigitos(empresa.cnpj),
      config.uf ?? '',
      somenteDigitos(config.inscricaoEstadual) || '',
      empresa.codigoMunicipio ?? '',
      empresa.inscricaoMunicipal ?? '',
      '', // SUFRAMA
    ]);

    this.fecharBloco('0990', inicio);
  }

  blocoC(empresa: DadosEmpresaEfd, notas: DadosNotaEfd[]): void {
    const inicio = this.linhas.length;
    const temMovimento = notas.length > 0;
    this.adicionar('C001', [temMovimento ? '0' : '1']);

    if (temMovimento) {
      this.adicionar('C010', [somenteDigitos(empresa.cnpj), '2']); // IND_ESCRI=2, apuração por documento (C100/C170)

      for (const nota of notas) {
        const indOper = nota.direcao === 'entrada' ? '0' : '1';
        const indEmit = nota.direcao === 'entrada' ? '1' : '0';
        const somar = (campo: keyof DadosItemEfd) => nota.itens.reduce((soma, item) => soma + (item[campo] as number), 0);
        const valorMercadorias = somar('valorTotal');

        this.adicionar('C100', [
          indOper,
          indEmit,
          '', // COD_PART -- cadastro de participantes (0150) não implementado
          nota.modelo,
          '00', // COD_SIT -- sempre "regular", cancelamento não modelado
          nota.serie,
          nota.numero,
          nota.chaveAcesso,
          formatarDataEfd(nota.dataEmissao),
          formatarDataEfd(nota.dataEmissao),
          formatarValorEfd(nota.valorTotal),
          '0', // IND_PGTO -- à vista (simplificação, forma de pagamento detalhada não propagada aqui)
          formatarValorEfd(0),
          formatarValorEfd(0),
          formatarValorEfd(valorMercadorias),
          '9', // IND_FRT -- sem transporte (frete não modelado por nota)
          formatarValorEfd(0),
          formatarValorEfd(0),
          formatarValorEfd(0),
          formatarValorEfd(0), // VL_BC_ICMS -- base não capturada separadamente
          formatarValorEfd(somar('valorIcms')),
          formatarValorEfd(0),
          formatarValorEfd(somar('valorIcmsSt')),
          formatarValorEfd(somar('valorIpi')),
          formatarValorEfd(somar('valorPis')),
          formatarValorEfd(somar('valorCofins')),
          formatarValorEfd(0),
          formatarValorEfd(0),
        ]);

        for (const item of nota.itens) {
          const aliqPis = item.valorTotal > 0 ? (item.valorPis / item.valorTotal) * 100 : 0;
          const aliqCofins = item.valorTotal > 0 ? (item.valorCofins / item.valorTotal) * 100 : 0;

          this.adicionar('C170', [
            item.numeroItem,
            item.codigoProduto ?? '',
            item.descricao,
            formatarValorEfd(item.quantidade),
            '', // UNID -- não capturada pelo parser hoje
            formatarValorEfd(item.valorTotal),
            formatarValorEfd(0),
            '0', // IND_MOV -- 0=há movimentação física (produto, não serviço)
            item.cstIcms ?? '',
            item.cfop,
            '', // COD_NAT
            formatarValorEfd(0), // VL_BC_ICMS
            formatarValorEfd(0), // ALIQ_ICMS
            formatarValorEfd(item.valorIcms),
            formatarValorEfd(0), // VL_BC_ICMS_ST
            formatarValorEfd(0), // ALIQ_ST
            formatarValorEfd(item.valorIcmsSt),
            '', // IND_APUR
            '', // CST_IPI
            '', // COD_ENQ
            formatarValorEfd(0), // VL_BC_IPI
            formatarValorEfd(0), // ALIQ_IPI
            formatarValorEfd(item.valorIpi),
            item.cstPis ?? '',
            formatarValorEfd(item.valorTotal),
            formatarAliquotaEfd(aliqPis),
            '',
            '',
            formatarValorEfd(item.valorPis),
            item.cstCofins ?? '',
            formatarValorEfd(item.valorTotal),
            formatarAliquotaEfd(aliqCofins),
            '',
            '',
            formatarValorEfd(item.valorCofins),
            '', // COD_CTA
          ]);
        }
      }
    }

    this.fecharBloco('C990', inicio);
  }

  /** Só cumulativo nesta versão -- M100/M105/M500/M505 (crédito não-cumulativo) nunca
   * emitidos, bloqueado antes de chegar aqui (ver GerarEfdContribuicoesUseCase). */
  blocoM(receitaBrutaSaida: number): void {
    const inicio = this.linhas.length;
    const temMovimento = receitaBrutaSaida > 0;
    this.adicionar('M001', [temMovimento ? '0' : '1']);

    if (temMovimento) {
      const valorPisApurado = Math.round(receitaBrutaSaida * (ALIQUOTA_PIS_CUMULATIVO / 100) * 100) / 100;
      const valorCofinsApurado = Math.round(receitaBrutaSaida * (ALIQUOTA_COFINS_CUMULATIVO / 100) * 100) / 100;

      this.adicionar('M200', [
        formatarValorEfd(0), // VL_TOT_CONT_NC_PER
        formatarValorEfd(0), // VL_TOT_CRED_DESC
        formatarValorEfd(0), // VL_TOT_CRED_DESC_ANT
        formatarValorEfd(0), // VL_TOT_CONT_NC_DEV
        formatarValorEfd(0), // VL_RET_NC
        formatarValorEfd(0), // VL_OUT_DED_NC
        formatarValorEfd(0), // VL_CONT_NC_REC
        formatarValorEfd(valorPisApurado), // VL_TOT_CONT_CUM_PER
        formatarValorEfd(0), // VL_RET_CUM -- retenção na fonte não modelada
        formatarValorEfd(0), // VL_OUT_DED_CUM
        formatarValorEfd(valorPisApurado), // VL_CONT_CUM_REC
        formatarValorEfd(valorPisApurado), // VL_TOT_CONT_REC
      ]);
      this.adicionar('M210', [
        COD_CONT_CUMULATIVO_ALIQUOTA_BASICA,
        formatarValorEfd(receitaBrutaSaida),
        formatarValorEfd(receitaBrutaSaida),
        formatarAliquotaEfd(ALIQUOTA_PIS_CUMULATIVO),
        '',
        '',
        formatarValorEfd(valorPisApurado),
        formatarValorEfd(0),
        formatarValorEfd(0),
        formatarValorEfd(0),
        formatarValorEfd(0),
        formatarValorEfd(valorPisApurado),
      ]);

      this.adicionar('M600', [
        formatarValorEfd(0),
        formatarValorEfd(0),
        formatarValorEfd(0),
        formatarValorEfd(0),
        formatarValorEfd(0),
        formatarValorEfd(0),
        formatarValorEfd(0),
        formatarValorEfd(valorCofinsApurado),
        formatarValorEfd(0),
        formatarValorEfd(0),
        formatarValorEfd(valorCofinsApurado),
        formatarValorEfd(valorCofinsApurado),
      ]);
      this.adicionar('M610', [
        COD_CONT_CUMULATIVO_ALIQUOTA_BASICA,
        formatarValorEfd(receitaBrutaSaida),
        formatarValorEfd(receitaBrutaSaida),
        formatarAliquotaEfd(ALIQUOTA_COFINS_CUMULATIVO),
        '',
        '',
        formatarValorEfd(valorCofinsApurado),
        formatarValorEfd(0),
        formatarValorEfd(0),
        formatarValorEfd(0),
        formatarValorEfd(0),
        formatarValorEfd(valorCofinsApurado),
      ]);
    }

    this.fecharBloco('M990', inicio);
  }

  /** Bloco 9 (controle/encerramento) + 9999 (encerramento do arquivo, fora do bloco 9) --
   * sempre por último. Devolve o conteúdo completo do arquivo. */
  finalizar(): string {
    const inicioBloco9 = this.linhas.length;
    this.adicionar('9001', ['0']);

    const tiposAntes = Array.from(this.contagemPorRegistro.entries());
    const qtdLinhas9900 = tiposAntes.length + 3; // +9900, +9990, +9999 como tipos novos
    for (const [reg, qtd] of tiposAntes) {
      this.adicionar('9900', [reg, qtd]);
    }
    this.adicionar('9900', ['9900', qtdLinhas9900]);
    this.adicionar('9900', ['9990', 1]);
    this.adicionar('9900', ['9999', 1]);

    // QTD_LIN_9 inclui o 9999 na contagem, apesar de não pertencer ao Bloco 9 (nota explícita do Guia).
    const qtdLinhasBloco9 = this.linhas.length - inicioBloco9 + 2; // +1 pro 9990, +1 pro 9999
    this.adicionar('9990', [qtdLinhasBloco9]);

    const qtdLinhasArquivo = this.linhas.length + 1;
    this.adicionar('9999', [qtdLinhasArquivo]);

    return this.linhas.join('');
  }
}
