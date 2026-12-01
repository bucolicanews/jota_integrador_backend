import { formatarDataEfd, formatarValorEfd, somenteDigitos } from './gerador-efd-contribuicoes';

/**
 * Gerador do arquivo EFD ICMS/IPI (SPED Fiscal) -- layout confirmado contra o Guia Prático
 * EFD-ICMS/IPI v3.2.3 (PDF oficial gov.br/sped, atualização 06/05/2026). Escopo desta
 * versão (decisão explícita, ver plano da sessão 2026-12-01): Blocos 0+C+E+9 apenas; B/D/G/
 * H/K/1 sempre vazios (ISS substituto, serviços de transporte/comunicação, CIAP, inventário
 * físico e controle de produção/estoque não modelados nesta versão). Reaproveita as mesmas
 * notas_fiscais já usadas pelo GerarEfdContribuicoesUseCase (classificarDirecao já resolve
 * entrada/saída).
 *
 * Simplificações desta versão (nunca escondidas -- GerarEfdIcmsIpiUseCase acumula tudo no
 * array `avisos` devolvido junto com o arquivo):
 * - C170 (itens) só é emitido para notas de ENTRADA. Pra notas de SAÍDA de emissão própria,
 *   o Guia Prático só admite C170 quando acompanhado de C176/C180/C181/C177 (não
 *   implementados) -- regra geral é só C100+C190 para emissão própria.
 * - C190 (registro analítico) agrupa por CST_ICMS+CFOP apenas -- ALIQ_ICMS sempre 0 (base de
 *   cálculo do ICMS por item não é capturada pelo parser hoje, não dá pra calcular alíquota
 *   efetiva nem agrupar por ela corretamente).
 * - CST_ICMS (C170/C190) usa o valor bruto capturado do XML, que é CSOSN (101-900) quando a
 *   contraparte da operação é optante do Simples Nacional -- nunca convertido pra CST real.
 * - VL_BC_ICMS, VL_BC_ICMS_ST, VL_BC_IPI, ALIQ_ICMS, ALIQ_IPI: sempre 0 -- bases de cálculo
 *   não existem em notas_fiscais_itens hoje, só os valores de imposto já destacados.
 * - E110/E520: sem saldo credor anterior (VL_SLD_CREDOR_ANT/VL_SD_ANT_IPI sempre 0) -- este
 *   gerador não mantém histórico de apurações entre períodos.
 * - COD_PART (C100), COD_ITEM (0200), COD_NAT (0400), COD_OBS (0460), COD_CTA: cadastros
 *   auxiliares do Bloco 0 não implementados -- ficam em branco.
 * - UNID (C170): unidade do item não é capturada pelo parser hoje -- fica em branco.
 * - VL_PIS/VL_COFINS/VL_PIS_ST/VL_COFINS_ST (C100): zerados -- fora do escopo deste arquivo
 *   (ver EFD Contribuições para PIS/COFINS).
 * - COD_SIT sempre "00" (regular) -- cancelamento de NFe/NFCe não é modelado em
 *   notas_fiscais.status hoje.
 */

const DELIMITADOR = '|';
const QUEBRA_LINHA = '\r\n';

function montarLinha(campos: Array<string | number | null | undefined>): string {
  const corpo = campos.map((c) => (c === null || c === undefined ? '' : String(c))).join(DELIMITADOR);
  return `${DELIMITADOR}${corpo}${DELIMITADOR}${QUEBRA_LINHA}`;
}

export interface DadosEmpresaEfdIcmsIpi {
  razaoSocial: string;
  cnpj: string;
  codigoMunicipio: string | null;
  inscricaoMunicipal: string | null;
}

export interface DadosConfigEfdIcmsIpi {
  uf: string | null;
  inscricaoEstadual: string | null;
  indicadorAtividade: '0' | '1';
  indicadorPerfil: 'A' | 'B' | 'C';
  codVersaoLeiaute: string;
}

export interface DadosItemEfdIcmsIpi {
  numeroItem: number;
  codigoProduto: string | null;
  descricao: string;
  quantidade: number;
  valorTotal: number;
  cfop: string;
  /** Bruto como veio -- CST (00-90) ou CSOSN (101-900) se a contraparte for Simples Nacional. Nunca normalizado. */
  cstIcms: string | null;
  valorIcms: number;
  valorIcmsSt: number;
  valorIpi: number;
  cstIpi: string | null;
}

export interface DadosNotaEfdIcmsIpi {
  direcao: 'entrada' | 'saida';
  modelo: string;
  numero: string;
  serie: string;
  chaveAcesso: string;
  dataEmissao: string;
  valorTotal: number;
  itens: DadosItemEfdIcmsIpi[];
}

interface GrupoC190 {
  cstIcms: string;
  cfop: string;
  vlOpr: number;
  vlIcms: number;
  vlIcmsSt: number;
  vlIpi: number;
}

function agruparParaC190(itens: DadosItemEfdIcmsIpi[]): GrupoC190[] {
  const grupos = new Map<string, GrupoC190>();
  for (const item of itens) {
    const cstIcms = item.cstIcms ?? '';
    const chave = `${cstIcms}|${item.cfop}`;
    const grupo = grupos.get(chave) ?? { cstIcms, cfop: item.cfop, vlOpr: 0, vlIcms: 0, vlIcmsSt: 0, vlIpi: 0 };
    grupo.vlOpr += item.valorTotal + item.valorIcmsSt + item.valorIpi;
    grupo.vlIcms += item.valorIcms;
    grupo.vlIcmsSt += item.valorIcmsSt;
    grupo.vlIpi += item.valorIpi;
    grupos.set(chave, grupo);
  }
  return Array.from(grupos.values());
}

/** Acumula linhas + contagem por tipo de registro (pro Bloco 9) conforme vai montando o
 * arquivo -- um método por bloco, chamados na ordem 0→B→C→D→E→G→H→K→1→9 por
 * GerarEfdIcmsIpiUseCase. */
export class GeradorEfdIcmsIpi {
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

  /** Blocos B/D/G/H/K/1 -- sempre vazios nesta versão. `prefixo` é o código do bloco
   * ("B","D","G","H","K","1") -- abertura é `${prefixo}001`, fechamento `${prefixo}990`. */
  blocoVazio(prefixo: string): void {
    const inicio = this.linhas.length;
    this.adicionar(`${prefixo}001`, ['1']);
    this.fecharBloco(`${prefixo}990`, inicio);
  }

  bloco0(empresa: DadosEmpresaEfdIcmsIpi, config: DadosConfigEfdIcmsIpi, dataInicio: string, dataFim: string): void {
    const inicio = this.linhas.length;
    this.adicionar('0000', [
      config.codVersaoLeiaute,
      '0', // COD_FIN -- 0=remessa original, nunca retificadora nesta versão
      formatarDataEfd(dataInicio),
      formatarDataEfd(dataFim),
      empresa.razaoSocial,
      somenteDigitos(empresa.cnpj),
      '', // CPF -- contribuinte sempre PJ nesta plataforma
      config.uf ?? '',
      somenteDigitos(config.inscricaoEstadual) || '',
      empresa.codigoMunicipio ?? '',
      empresa.inscricaoMunicipal ?? '',
      '', // SUFRAMA
      config.indicadorPerfil,
      config.indicadorAtividade,
    ]);

    this.adicionar('0001', ['0']); // bloco 0 sempre com dados (0000 já é informação)
    this.fecharBloco('0990', inicio);
  }

  blocoC(notas: DadosNotaEfdIcmsIpi[]): void {
    const inicio = this.linhas.length;
    const temMovimento = notas.length > 0;
    this.adicionar('C001', [temMovimento ? '0' : '1']);

    for (const nota of notas) {
      const indOper = nota.direcao === 'entrada' ? '0' : '1';
      const indEmit = nota.direcao === 'entrada' ? '1' : '0';
      const somar = (campo: 'valorIcms' | 'valorIcmsSt' | 'valorIpi' | 'valorTotal') =>
        nota.itens.reduce((soma, item) => soma + item[campo], 0);
      const valorMercadorias = nota.itens.length > 0 ? somar('valorTotal') : nota.valorTotal;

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
        formatarDataEfd(nota.dataEmissao), // DT_E_S -- mesma data de emissão, simplificação
        formatarValorEfd(nota.valorTotal),
        '0', // IND_PGTO -- à vista (forma de pagamento detalhada não propagada aqui)
        formatarValorEfd(0),
        formatarValorEfd(0),
        formatarValorEfd(valorMercadorias),
        '9', // IND_FRT -- sem transporte (frete não modelado por nota)
        formatarValorEfd(0),
        formatarValorEfd(0),
        formatarValorEfd(0),
        formatarValorEfd(0), // VL_BC_ICMS
        formatarValorEfd(somar('valorIcms')),
        formatarValorEfd(0), // VL_BC_ICMS_ST
        formatarValorEfd(somar('valorIcmsSt')),
        formatarValorEfd(somar('valorIpi')),
        formatarValorEfd(0), // VL_PIS -- fora do escopo deste arquivo
        formatarValorEfd(0), // VL_COFINS
        formatarValorEfd(0), // VL_PIS_ST
        formatarValorEfd(0), // VL_COFINS_ST
      ]);

      if (nota.direcao === 'entrada') {
        for (const item of nota.itens) {
          this.adicionar('C170', [
            item.numeroItem,
            item.codigoProduto ?? '',
            item.descricao,
            formatarValorEfd(item.quantidade),
            '', // UNID -- não capturada pelo parser hoje
            formatarValorEfd(item.valorTotal),
            formatarValorEfd(0), // VL_DESC
            '0', // IND_MOV -- 0=há movimentação física (mercadoria, não serviço)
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
            item.cstIpi ?? '',
            '', // COD_ENQ
            formatarValorEfd(0), // VL_BC_IPI
            formatarValorEfd(0), // ALIQ_IPI
            formatarValorEfd(item.valorIpi),
            '', // CST_PIS -- fora do escopo deste arquivo
            formatarValorEfd(0), // VL_BC_PIS
            formatarValorEfd(0), // ALIQ_PIS (%)
            formatarValorEfd(0), // QUANT_BC_PIS
            formatarValorEfd(0), // ALIQ_PIS (R$)
            formatarValorEfd(0), // VL_PIS
            '', // CST_COFINS
            formatarValorEfd(0), // VL_BC_COFINS
            formatarValorEfd(0), // ALIQ_COFINS (%)
            formatarValorEfd(0), // QUANT_BC_COFINS
            formatarValorEfd(0), // ALIQ_COFINS (R$)
            formatarValorEfd(0), // VL_COFINS
            '', // COD_CTA
            formatarValorEfd(0), // VL_ABAT_NT
          ]);
        }
      }

      for (const grupo of agruparParaC190(nota.itens)) {
        this.adicionar('C190', [
          grupo.cstIcms,
          grupo.cfop,
          formatarValorEfd(0), // ALIQ_ICMS -- não calculável (sem base de cálculo por item)
          formatarValorEfd(grupo.vlOpr),
          formatarValorEfd(0), // VL_BC_ICMS
          formatarValorEfd(grupo.vlIcms),
          formatarValorEfd(0), // VL_BC_ICMS_ST
          formatarValorEfd(grupo.vlIcmsSt),
          formatarValorEfd(0), // VL_RED_BC
          formatarValorEfd(grupo.vlIpi),
          '', // COD_OBS
        ]);
      }
    }

    this.fecharBloco('C990', inicio);
  }

  /** E100/E110 (ICMS) sempre emitidos, mesmo zerados. E500/E510/E520 (IPI) só se
   * `indicadorAtividade==='0'` (industrial ou equiparado) -- regra do próprio Guia Prático
   * (registro 0000 nota do campo IND_ATIV). */
  blocoE(notas: DadosNotaEfdIcmsIpi[], indicadorAtividade: '0' | '1', dataInicio: string, dataFim: string): void {
    const inicio = this.linhas.length;
    this.adicionar('E001', ['0']);

    const todosGrupos = notas.flatMap((nota) => agruparParaC190(nota.itens).map((grupo) => ({ ...grupo, direcao: nota.direcao })));
    const totalIcmsSaida = todosGrupos.filter((g) => g.direcao === 'saida').reduce((soma, g) => soma + g.vlIcms, 0);
    const totalIcmsEntrada = todosGrupos.filter((g) => g.direcao === 'entrada').reduce((soma, g) => soma + g.vlIcms, 0);
    const saldoIcms = totalIcmsSaida - totalIcmsEntrada;

    this.adicionar('E100', [formatarDataEfd(dataInicio), formatarDataEfd(dataFim)]);
    this.adicionar('E110', [
      formatarValorEfd(totalIcmsSaida), // VL_TOT_DEBITOS
      formatarValorEfd(0), // VL_AJ_DEBITOS
      formatarValorEfd(0), // VL_TOT_AJ_DEBITOS
      formatarValorEfd(0), // VL_ESTORNOS_CRED
      formatarValorEfd(totalIcmsEntrada), // VL_TOT_CREDITOS
      formatarValorEfd(0), // VL_AJ_CREDITOS
      formatarValorEfd(0), // VL_TOT_AJ_CREDITOS
      formatarValorEfd(0), // VL_ESTORNOS_DEB
      formatarValorEfd(0), // VL_SLD_CREDOR_ANT -- sem histórico entre períodos nesta versão
      formatarValorEfd(Math.max(0, saldoIcms)), // VL_SLD_APURADO
      formatarValorEfd(0), // VL_TOT_DED
      formatarValorEfd(Math.max(0, saldoIcms)), // VL_ICMS_RECOLHER
      formatarValorEfd(Math.max(0, -saldoIcms)), // VL_SLD_CREDOR_TRANSPORTAR
      formatarValorEfd(0), // DEB_ESP
    ]);

    if (indicadorAtividade === '0') {
      const itensIpi = notas.flatMap((nota) => nota.itens.map((item) => ({ ...item, direcao: nota.direcao })));
      const gruposIpi = new Map<string, { cfop: string; cstIpi: string; vlCont: number; vlIpi: number }>();
      for (const item of itensIpi) {
        const cstIpi = item.cstIpi ?? '';
        const chave = `${item.cfop}|${cstIpi}`;
        const grupo = gruposIpi.get(chave) ?? { cfop: item.cfop, cstIpi, vlCont: 0, vlIpi: 0 };
        grupo.vlCont += item.valorTotal;
        grupo.vlIpi += item.valorIpi;
        gruposIpi.set(chave, grupo);
      }

      this.adicionar('E500', ['0', formatarDataEfd(dataInicio), formatarDataEfd(dataFim)]);
      for (const grupo of gruposIpi.values()) {
        this.adicionar('E510', [grupo.cfop, grupo.cstIpi, formatarValorEfd(grupo.vlCont), formatarValorEfd(0), formatarValorEfd(grupo.vlIpi)]);
      }
      const debIpi = Array.from(gruposIpi.values())
        .filter((g) => g.cfop.startsWith('5') || g.cfop.startsWith('6'))
        .reduce((soma, g) => soma + g.vlIpi, 0);
      const credIpi = Array.from(gruposIpi.values())
        .filter((g) => g.cfop.startsWith('1') || g.cfop.startsWith('2') || g.cfop.startsWith('3'))
        .reduce((soma, g) => soma + g.vlIpi, 0);
      const saldoIpi = debIpi - credIpi;
      this.adicionar('E520', [
        formatarValorEfd(0), // VL_SD_ANT_IPI
        formatarValorEfd(debIpi),
        formatarValorEfd(credIpi),
        formatarValorEfd(0), // VL_OD_IPI
        formatarValorEfd(0), // VL_OC_IPI
        formatarValorEfd(Math.max(0, -saldoIpi)), // VL_SC_IPI
        formatarValorEfd(Math.max(0, saldoIpi)), // VL_SD_IPI
      ]);
    }

    this.fecharBloco('E990', inicio);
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

    const qtdLinhasBloco9 = this.linhas.length - inicioBloco9 + 2; // +1 pro 9990, +1 pro 9999
    this.adicionar('9990', [qtdLinhasBloco9]);

    const qtdLinhasArquivo = this.linhas.length + 1;
    this.adicionar('9999', [qtdLinhasArquivo]);

    return this.linhas.join('');
  }
}
