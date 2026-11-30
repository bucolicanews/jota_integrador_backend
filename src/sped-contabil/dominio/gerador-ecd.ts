import { GrupoContaContabil, NaturezaSaldo, naturezaDoGrupo } from '../../plano-de-contas/dominio/plano-conta';
import { PlanoConta } from '../../plano-de-contas/aplicacao/portas/plano-contas-repositorio.port';

/**
 * Gerador do arquivo ECD (SPED Contábil) -- layout confirmado contra o Manual de Orientação
 * da ECD, Leiaute 9, atualização jan/2026 (PDF oficial gov.br/sped, 235 páginas lidas
 * integralmente). Escopo desta versão (decisão explícita, ver plano da sessão 2026-11-30):
 * Bloco I completo (lançamentos/plano de contas/saldos) + Bloco J completo (Balanço J100 +
 * DRE J150, reaproveitando a hierarquia do próprio plano de contas como agrupamento --
 * I051/Plano de Contas Referencial facultativo e Bloco K (conglomerados) condicionado ficam
 * de fora, não são o caso típico da carteira).
 *
 * Simplificações desta versão (documentadas, nunca escondidas -- GerarEcdUseCase acumula no
 * array `avisos`):
 * - Sempre ano-calendário completo (01/01-31/12) -- abertura/cisão/fusão/encerramento no meio
 *   do ano não são tratados (IND_SIT_ESP/IND_SIT_INI_PER sempre "situação normal").
 * - I030 (termo de abertura): campos sobre o protocolo físico/DNRC (DNRC_ABERT, NUM_ORD,
 *   QTD_LIN, DT_ARQ, DT_ARQ_CONV) não são geridos pelo sistema -- ficam em branco.
 * - I075 (histórico padronizado) não implementado -- COD_HIST_PAD sempre em branco no I250.
 * - COD_CCUS (centro de custo) não modelado -- sempre em branco (I155/I250/J100/J150).
 * - COD_PART (participante) não modelado em lançamento contábil -- sempre em branco no I250.
 * - COD_NAT (I050) e IND_COD_AGL (J100/J150) usam convenção comum do SPED (COD_NAT:
 *   01-Ativo/02-Passivo/03-PL/04-Receita/05-Resultado devedora; IND_COD_AGL: T-Totalizador/
 *   D-Detalhe) -- não confirmados byte a byte contra a tabela oficial nesta pesquisa, revisar
 *   antes de declaração real.
 */

const DELIMITADOR = '|';
const QUEBRA_LINHA = '\r\n';
const COD_VER_LC = '9.00'; // Leiaute 9, vigente desde ano-calendário 2020 -- confirmado na pesquisa, diferente do COD_VER da EFD Contribuições (não confirmado), por isso aqui fica hardcoded.

function formatarDataEcd(iso: string): string {
  const [ano, mes, dia] = iso.slice(0, 10).split('-');
  return `${dia}${mes}${ano}`;
}

function formatarValorEcd(valor: number): string {
  return Math.abs(valor).toFixed(2).replace('.', ',');
}

function montarLinha(campos: Array<string | number | null | undefined>): string {
  const corpo = campos.map((c) => (c === null || c === undefined ? '' : String(c))).join(DELIMITADOR);
  return `${DELIMITADOR}${corpo}${DELIMITADOR}${QUEBRA_LINHA}`;
}

/** 'D'/'C' -- SPED sempre separa valor absoluto do indicador de débito/crédito. */
function indicadorDC(valor: number, naturezaBase: NaturezaSaldo): 'D' | 'C' {
  const natural: 'D' | 'C' = naturezaBase === 'devedora' ? 'D' : 'C';
  if (valor >= 0) return natural;
  return natural === 'D' ? 'C' : 'D';
}

function codNaturezaEcd(grupo: GrupoContaContabil): string {
  switch (grupo) {
    case 'ativo':
      return '01';
    case 'passivo':
      return '02';
    case 'patrimonio_liquido':
      return '03';
    case 'receita':
      return '04';
    case 'custo':
    case 'despesa':
      return '05';
    default:
      return '09';
  }
}

function nivelDaConta(conta: PlanoConta, porId: Map<string, PlanoConta>): number {
  let nivel = 1;
  let atual = conta;
  while (atual.contaPaiId) {
    const pai = porId.get(atual.contaPaiId);
    if (!pai) break;
    nivel += 1;
    atual = pai;
  }
  return nivel;
}

export interface DadosEmpresaEcd {
  razaoSocial: string;
  cnpj: string;
  codigoMunicipio: string | null;
  inscricaoMunicipal: string | null;
}

export interface DadosConfigEcd {
  uf: string | null;
  inscricaoEstadual: string | null;
  nire: string | null;
  indicadorGrandePorte: 'S' | 'N';
}

export interface SaldoContaEcd {
  contaId: string;
  saldoInicial: number;
  totalDebito: number;
  totalCredito: number;
  saldoFinal: number;
}

export interface SaldoAgregadoEcd {
  saldoInicial: number;
  totalDebito: number;
  totalCredito: number;
  saldoFinal: number;
}

/** Percorre a árvore do plano de contas (via `contaPaiId`) somando o saldo das contas
 * analíticas pra cada conta sintética ancestral -- não existe nenhum usecase hoje que faça
 * essa agregação (relatórios atuais só devolvem saldo de conta analítica, que é quem recebe
 * lançamento direto). Memoizado, funciona em qualquer profundidade de hierarquia. */
export function agregarSaldosArvore(contas: PlanoConta[], saldosAnaliticos: Map<string, SaldoContaEcd>): Map<string, SaldoAgregadoEcd> {
  const filhosPorPai = new Map<string, PlanoConta[]>();
  for (const conta of contas) {
    if (conta.contaPaiId) {
      const lista = filhosPorPai.get(conta.contaPaiId) ?? [];
      lista.push(conta);
      filhosPorPai.set(conta.contaPaiId, lista);
    }
  }

  const resultado = new Map<string, SaldoAgregadoEcd>();
  const vazio: SaldoAgregadoEcd = { saldoInicial: 0, totalDebito: 0, totalCredito: 0, saldoFinal: 0 };

  function soma(a: SaldoAgregadoEcd, b: SaldoAgregadoEcd): SaldoAgregadoEcd {
    return {
      saldoInicial: a.saldoInicial + b.saldoInicial,
      totalDebito: a.totalDebito + b.totalDebito,
      totalCredito: a.totalCredito + b.totalCredito,
      saldoFinal: a.saldoFinal + b.saldoFinal,
    };
  }

  function calcular(conta: PlanoConta): SaldoAgregadoEcd {
    const existente = resultado.get(conta.id);
    if (existente) return existente;

    let agregado: SaldoAgregadoEcd;
    if (!conta.sintetica) {
      const saldo = saldosAnaliticos.get(conta.id);
      agregado = saldo ? { saldoInicial: saldo.saldoInicial, totalDebito: saldo.totalDebito, totalCredito: saldo.totalCredito, saldoFinal: saldo.saldoFinal } : vazio;
    } else {
      const filhos = filhosPorPai.get(conta.id) ?? [];
      agregado = filhos.map(calcular).reduce(soma, vazio);
    }
    resultado.set(conta.id, agregado);
    return agregado;
  }

  for (const conta of contas) calcular(conta);
  return resultado;
}

export interface PartidaEcd {
  contaId: string;
  tipo: 'debito' | 'credito';
  valor: number;
}

export interface LancamentoEcd {
  dataCompetencia: string;
  historico: string;
  partidas: PartidaEcd[];
}

export class GeradorEcd {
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

  blocoVazio(prefixo: string): void {
    const inicio = this.linhas.length;
    this.adicionar(`${prefixo}001`, ['1']);
    this.fecharBloco(`${prefixo}990`, inicio);
  }

  bloco0(empresa: DadosEmpresaEcd, config: DadosConfigEcd, dataInicio: string, dataFim: string): void {
    const inicio = this.linhas.length;
    this.adicionar('0000', [
      '9', // LECD -- leiaute 9
      formatarDataEcd(dataInicio),
      formatarDataEcd(dataFim),
      empresa.razaoSocial,
      empresa.cnpj.replace(/\D/g, ''),
      config.uf ?? '',
      config.inscricaoEstadual ?? '',
      empresa.codigoMunicipio ?? '',
      empresa.inscricaoMunicipal ?? '',
      '0', // IND_SIT_ESP -- situação normal (sem cisão/fusão/incorporação/extinção nesta versão)
      '0', // IND_SIT_INI_PER -- normal
      config.nire ? 'S' : 'N', // IND_NIRE
      '0', // IND_FIN_ESC -- escrituração completa
      '', // COD_HASH_SUB -- só retificadora
      config.indicadorGrandePorte,
      '0', // TIP_ECD -- 0=completa
      '', // COD_SCP
      '', // IDENT_MF -- moeda funcional, não usada
      'N', // IND_ESC_CONS -- não consolida (Bloco K fora de escopo)
      'N', // IND_CENTRALIZADA
      'N', // IND_MUDANC_PC -- plano de contas não mudou no período (simplificação)
      '0', // COD_PLAN_REF -- plano de contas referencial facultativo, não usado nesta versão
    ]);
    this.adicionar('0001', ['0']);
    this.fecharBloco('0990', inicio);
  }

  /** Bloco C -- info recuperada da ECD anterior, o próprio PVA preenche, nunca o gerador. */
  blocoC(): void {
    const inicio = this.linhas.length;
    this.adicionar('C001', ['1']);
    this.fecharBloco('C990', inicio);
  }

  blocoI(contas: PlanoConta[], saldosAnaliticos: Map<string, SaldoContaEcd>, lancamentos: LancamentoEcd[], dataInicio: string, dataFim: string): void {
    const inicio = this.linhas.length;
    this.adicionar('I001', ['0']);
    this.adicionar('I010', ['G', COD_VER_LC]); // IND_ESC='G' -- Diário geral (sem escrituração resumida/auxiliar nesta versão)
    this.adicionar('I030', ['', '', '', '', '', '', '', '', '', formatarDataEcd(dataFim)]); // termo de abertura -- só DT_EX_SOCIAL preenchido, resto são dados de protocolo DNRC não geridos pelo sistema

    const porId = new Map(contas.map((conta) => [conta.id, conta]));
    for (const conta of contas) {
      this.adicionar('I050', [
        formatarDataEcd(dataInicio), // DT_ALT -- sem histórico de alteração do plano, usa início do período como convenção
        codNaturezaEcd(conta.grupo),
        conta.sintetica ? 'S' : 'A',
        nivelDaConta(conta, porId),
        conta.codigo,
        conta.contaPaiId ? (porId.get(conta.contaPaiId)?.codigo ?? '') : '',
        conta.nome,
      ]);
    }

    this.adicionar('I150', [formatarDataEcd(dataInicio), formatarDataEcd(dataFim)]);
    for (const [contaId, saldo] of saldosAnaliticos) {
      const conta = porId.get(contaId);
      if (!conta) continue;
      const natureza = naturezaDoGrupo(conta.grupo);
      this.adicionar('I155', [
        conta.codigo,
        '', // COD_CCUS
        formatarValorEcd(saldo.saldoInicial),
        indicadorDC(saldo.saldoInicial, natureza),
        formatarValorEcd(saldo.totalDebito),
        formatarValorEcd(saldo.totalCredito),
        formatarValorEcd(saldo.saldoFinal),
        indicadorDC(saldo.saldoFinal, natureza),
      ]);
    }

    let numeroLancamento = 0;
    for (const lancamento of lancamentos) {
      numeroLancamento += 1;
      const valorLancamento = lancamento.partidas.filter((p) => p.tipo === 'debito').reduce((soma, p) => soma + p.valor, 0);
      this.adicionar('I200', [numeroLancamento, formatarDataEcd(lancamento.dataCompetencia), formatarValorEcd(valorLancamento), 'N', '']);
      for (const partida of lancamento.partidas) {
        const conta = porId.get(partida.contaId);
        this.adicionar('I250', [
          conta?.codigo ?? '',
          '', // COD_CCUS
          formatarValorEcd(partida.valor),
          partida.tipo === 'debito' ? 'D' : 'C',
          '', // NUM_ARQ
          '', // COD_HIST_PAD
          lancamento.historico,
          '', // COD_PART
        ]);
      }
    }

    this.fecharBloco('I990', inicio);
  }

  blocoJ(contas: PlanoConta[], saldosAgregados: Map<string, SaldoAgregadoEcd>, dataInicio: string, dataFim: string): void {
    const inicio = this.linhas.length;
    this.adicionar('J001', ['0']);
    this.adicionar('J005', [formatarDataEcd(dataInicio), formatarDataEcd(dataFim), '1', '']); // ID_DEM=1 -- demonstração da própria PJ

    const porId = new Map(contas.map((conta) => [conta.id, conta]));
    const contasBalanco = contas.filter((c) => c.grupo === 'ativo' || c.grupo === 'passivo' || c.grupo === 'patrimonio_liquido');
    for (const conta of contasBalanco) {
      const saldo = saldosAgregados.get(conta.id);
      if (!saldo) continue;
      const natureza = naturezaDoGrupo(conta.grupo);
      this.adicionar('J100', [
        conta.codigo,
        conta.sintetica ? 'T' : 'D', // IND_COD_AGL -- T=Totalizador, D=Detalhe (convenção comum SPED, não confirmada byte a byte)
        nivelDaConta(conta, porId),
        conta.contaPaiId ? (porId.get(conta.contaPaiId)?.codigo ?? '') : '',
        conta.grupo === 'ativo' ? 'A' : 'P',
        conta.nome,
        formatarValorEcd(saldo.saldoInicial),
        indicadorDC(saldo.saldoInicial, natureza),
        formatarValorEcd(saldo.saldoFinal),
        indicadorDC(saldo.saldoFinal, natureza),
        '', // NOTA_EXP_REF
      ]);
    }

    const contasResultado = contas.filter((c) => c.grupo === 'receita' || c.grupo === 'custo' || c.grupo === 'despesa');
    let ordem = 0;
    for (const conta of contasResultado) {
      const saldo = saldosAgregados.get(conta.id);
      if (!saldo) continue;
      ordem += 1;
      const natureza = naturezaDoGrupo(conta.grupo);
      this.adicionar('J150', [
        ordem,
        conta.codigo,
        conta.sintetica ? 'T' : 'D',
        nivelDaConta(conta, porId),
        conta.contaPaiId ? (porId.get(conta.contaPaiId)?.codigo ?? '') : '',
        conta.nome,
        formatarValorEcd(saldo.saldoInicial),
        indicadorDC(saldo.saldoInicial, natureza),
        formatarValorEcd(saldo.saldoFinal),
        indicadorDC(saldo.saldoFinal, natureza),
        conta.grupo === 'receita' ? 'R' : 'D',
        '', // NOTA_EXP_REF
      ]);
    }

    this.fecharBloco('J990', inicio);
  }

  finalizar(): string {
    const inicioBloco9 = this.linhas.length;
    this.adicionar('9001', ['0']);

    const tiposAntes = Array.from(this.contagemPorRegistro.entries());
    const qtdLinhas9900 = tiposAntes.length + 3;
    for (const [reg, qtd] of tiposAntes) {
      this.adicionar('9900', [reg, qtd]);
    }
    this.adicionar('9900', ['9900', qtdLinhas9900]);
    this.adicionar('9900', ['9990', 1]);
    this.adicionar('9900', ['9999', 1]);

    const qtdLinhasBloco9 = this.linhas.length - inicioBloco9 + 2;
    this.adicionar('9990', [qtdLinhasBloco9]);

    const qtdLinhasArquivo = this.linhas.length + 1;
    this.adicionar('9999', [qtdLinhasArquivo]);

    return this.linhas.join('');
  }
}
