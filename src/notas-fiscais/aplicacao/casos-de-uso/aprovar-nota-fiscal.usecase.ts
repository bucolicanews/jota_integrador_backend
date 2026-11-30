import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { AuditoriaService } from '../../../common/auditoria/auditoria.service';
import { CONTAS_PAGAR_REPOSITORIO, ContasPagarRepositorioPort } from '../../../contas-a-pagar/aplicacao/portas/contas-pagar-repositorio.port';
import { ParcelaGerada } from '../../../contas-a-pagar/dominio/conta-pagar';
import { CriarContaReceberUseCase } from '../../../contas-a-receber/aplicacao/casos-de-uso/criar-conta-receber.usecase';
import { DadosNovaPartida, LANCAMENTOS_REPOSITORIO, LancamentosRepositorioPort } from '../../../lancamentos-contabeis/aplicacao/portas/lancamentos-repositorio.port';
import { CFOPS_REPOSITORIO, CfopsRepositorioPort } from '../portas/cfops-repositorio.port';
import { ItemNotaFiscalPersistido, NotaFiscalDetalhe, PagamentoNotaFiscalPersistido } from '../portas/notas-fiscais-repositorio.port';
import { NOTAS_FISCAIS_REPOSITORIO, NotasFiscaisRepositorioPort } from '../portas/notas-fiscais-repositorio.port';

/** tPag do manual NFe 4.0 -- só dinheiro físico é certeza imediata, sem nada a conciliar depois. */
const FORMA_PAGAMENTO_DINHEIRO = '01';

/**
 * Nota só dispara baixa automática quando TODO o pagamento (pode ter mais de 1 detPag em
 * pagamento combinado) é dinheiro -- qualquer PIX/cartão/transferência no meio cancela a
 * baixa automática inteira (nunca baixa só a fração em dinheiro, a parcela única da conta
 * a receber é todo-ou-nada). PIX/transferência exigem conciliação bancária real (módulo
 * conciliacao-bancaria) antes de contar como recebido -- nunca presumir que caiu.
 *
 * indPag é só desqualificante quando vem '1' (a prazo) ou '2' (outros) -- NUNCA quando
 * null/ausente. Confirmado em XML real de NFCe (SEFAZ-PA, ERP LCV3.2.0): `<detPag>` sem
 * `indPag` nenhum, mesmo sendo venda de balcão 100% dinheiro -- indPag é campo opcional no
 * layout 4.00, muitos emissores de PDV simplesmente omitem. Exigir '0' explícito bloquearia
 * a baixa automática até no caso mais comum (NFCe de mercadinho) que essa feature existe
 * pra resolver.
 */
function ehPagamentoIntegralDinheiro(pagamentos: PagamentoNotaFiscalPersistido[]): boolean {
  if (pagamentos.length === 0) return false;
  return pagamentos.every((p) => p.indicadorPagamento !== '1' && p.indicadorPagamento !== '2' && p.formaPagamento === FORMA_PAGAMENTO_DINHEIRO);
}

/** nDup às vezes vem como "001"/"002" -- extrai o número; se não for numérico (XML fora do padrão), cai pra posição sequencial, nunca quebra a aprovação por isso. */
function numeroDaParcela(numeroDuplicata: string, posicao: number): number {
  const numero = parseInt(numeroDuplicata, 10);
  return Number.isFinite(numero) && numero > 0 ? numero : posicao + 1;
}

interface RateioCfop {
  cfop: string;
  contaDebitoId: string;
  valor: number;
}

/** Agrupa os itens por CFOP e resolve a conta de débito configurada pra cada um -- lança
 * BadRequestException nomeando o CFOP na primeira falta de configuração (nunca aprova
 * parcial, nunca lança numa conta chute). O valor de cada grupo já vem líquido de IBS/CBS
 * (esses vão pra "Impostos a Recuperar" quando configurada, calculado à parte). */
async function ratearPorCfop(itens: ItemNotaFiscalPersistido[], empresaId: string, cfopsRepositorio: CfopsRepositorioPort): Promise<RateioCfop[]> {
  const valorPorCfop = new Map<string, number>();
  for (const item of itens) {
    const valorLiquido = item.valorTotal - item.valorIbs - item.valorCbs;
    valorPorCfop.set(item.cfop, (valorPorCfop.get(item.cfop) ?? 0) + valorLiquido);
  }

  const rateio: RateioCfop[] = [];
  for (const [cfop, valor] of valorPorCfop) {
    const config = await cfopsRepositorio.buscarConfiguracao(empresaId, cfop);
    if (!config) {
      throw new BadRequestException(`Nenhuma conta de lançamento configurada pro CFOP "${cfop}" (Configurações > Notas Fiscais > CFOP)`);
    }
    rateio.push({ cfop, contaDebitoId: config.contaDebitoId, valor });
  }
  return rateio;
}

/**
 * Único lugar que transforma uma nota 'capturada' em lançamento contábil de verdade --
 * nunca acontece sozinho na ingestão (IngerirNotaFiscalUseCase), sempre depende de revisão
 * humana explícita.
 *
 * ENTRADA (compra) -- reescrito pra ratear por CFOP (antes: 1 lançamento genérico pra nota
 * inteira, nunca olhava item/CFOP): cria a conta a pagar direto pela porta (não mais via
 * CriarContaPagarUseCase, que só aceita 1 par de conta -- aqui pode ter N contas de débito,
 * 1 por CFOP distinto usado) e monta o lançamento manualmente, mesmo princípio do caminho
 * "dinheiro à vista" da saída logo abaixo: N débitos (1 por CFOP + 1 de Impostos a Recuperar
 * se a nota tiver IBS/CBS destacado e a conta estiver configurada) / 1 crédito (passivo
 * fornecedores, valor total da nota).
 *
 * Saída sem duplicata (NFCe) continua com os 2 caminhos de sempre:
 * - 100% dinheiro à vista + conta de baixa configurada: NUNCA cria conta a receber --
 *   lança direto D Caixa/Banco / C Receita (1 lançamento só, origem 'notas_fiscais').
 * - qualquer outro caso: cai no fluxo normal de CriarContaReceberUseCase.
 */
@Injectable()
export class AprovarNotaFiscalUseCase {
  constructor(
    @Inject(NOTAS_FISCAIS_REPOSITORIO) private readonly repositorio: NotasFiscaisRepositorioPort,
    @Inject(CONTAS_PAGAR_REPOSITORIO) private readonly contasPagarRepositorio: ContasPagarRepositorioPort,
    @Inject(LANCAMENTOS_REPOSITORIO) private readonly lancamentos: LancamentosRepositorioPort,
    @Inject(CFOPS_REPOSITORIO) private readonly cfopsRepositorio: CfopsRepositorioPort,
    private readonly criarContaReceber: CriarContaReceberUseCase,
    private readonly auditoria: AuditoriaService,
  ) {}

  async executar(id: string, empresaId: string, aprovadoPor: string): Promise<{ contaPagarId: string | null; contaReceberId: string | null }> {
    const nota = await this.repositorio.obterDetalhe(id, empresaId);
    if (!nota) throw new NotFoundException('Nota fiscal não encontrada');
    if (nota.status !== 'capturada') {
      throw new BadRequestException(`Nota já está "${nota.status}" -- só nota "capturada" pode ser aprovada`);
    }

    const config = await this.repositorio.buscarConfiguracaoLancamentos(empresaId);
    if (!config) {
      throw new BadRequestException('Configure as contas do lançamento automático de notas fiscais antes de aprovar (empresas/{id}/notas-fiscais/configuracao-lancamentos).');
    }

    const dataEmissao = nota.dataEmissao.slice(0, 10);
    const parcelasExplicitas: ParcelaGerada[] = nota.parcelas.map((parcela, indice) => ({
      numeroParcela: numeroDaParcela(parcela.numeroDuplicata, indice),
      valorParcela: parcela.valor,
      dataVencimento: parcela.dataVencimento,
    }));
    const temDuplicata = parcelasExplicitas.length > 0;

    let contaPagarId: string | null = null;
    let contaReceberId: string | null = null;

    if (nota.direcao === 'entrada') {
      if (nota.itens.length === 0) {
        throw new BadRequestException('Nota de entrada sem itens -- não há como ratear por CFOP');
      }
      const rateio = await ratearPorCfop(nota.itens, empresaId, this.cfopsRepositorio);
      const totalImpostosRecuperar = nota.itens.reduce((soma, item) => soma + item.valorIbs + item.valorCbs, 0);
      const segregaImpostosRecuperar = totalImpostosRecuperar > 0 && !!config.contaImpostosRecuperarId;

      // Conta "representativa" no cabeçalho da conta a pagar -- só informativa (a conta de
      // maior valor entre os CFOPs da nota); a verdade contábil fica nas partidas do lançamento.
      const contaRepresentativa = rateio.reduce((maior, atual) => (atual.valor > maior.valor ? atual : maior), rateio[0]);

      contaPagarId = await this.contasPagarRepositorio.criarComParcelas({
        empresaId,
        fornecedorId: nota.fornecedorId,
        fornecedor: nota.emitenteNome,
        descricao: this.descricao(nota),
        contaPatrimonialId: config.contaPatrimonialEntradaId,
        contaResultadoId: contaRepresentativa.contaDebitoId,
        dataEmissao,
        criadoPor: aprovadoPor,
        modo: temDuplicata ? 'explicito' : 'unico',
        valor: nota.valorTotal,
        quantidadeParcelas: temDuplicata ? parcelasExplicitas.length : 1,
        primeiroVencimento: temDuplicata ? parcelasExplicitas[0].dataVencimento : dataEmissao,
        intervaloDias: 0,
        parcelasExplicitas: temDuplicata ? parcelasExplicitas : undefined,
      });

      const partidas: DadosNovaPartida[] = rateio.map((item) => ({ contaId: item.contaDebitoId, tipo: 'debito', valor: item.valor }));
      if (segregaImpostosRecuperar) {
        partidas.push({ contaId: config.contaImpostosRecuperarId!, tipo: 'debito', valor: totalImpostosRecuperar });
      }
      partidas.push({ contaId: config.contaPatrimonialEntradaId, tipo: 'credito', valor: nota.valorTotal });

      await this.lancamentos.criar({
        empresaId,
        dataCompetencia: dataEmissao,
        historico: this.descricao(nota),
        documentoReferencia: contaPagarId,
        origem: 'contas_a_pagar',
        partidas,
        criadoPor: aprovadoPor,
      });
    } else if (!temDuplicata && config.contaRecebimentoVistaId && ehPagamentoIntegralDinheiro(nota.pagamentos)) {
      await this.lancamentos.criar({
        empresaId,
        dataCompetencia: dataEmissao,
        historico: `Recebimento à vista (dinheiro): ${this.descricao(nota)}`,
        documentoReferencia: nota.id,
        origem: 'notas_fiscais',
        partidas: [
          { contaId: config.contaRecebimentoVistaId, tipo: 'debito', valor: nota.valorTotal },
          { contaId: config.contaResultadoSaidaId, tipo: 'credito', valor: nota.valorTotal },
        ],
        criadoPor: aprovadoPor,
      });
    } else {
      contaReceberId = await this.criarContaReceber.executar({
        empresaId,
        clienteId: nota.clienteId,
        clienteNome: nota.destinatarioNome ?? 'Consumidor final',
        descricao: this.descricao(nota),
        contaPatrimonialId: config.contaPatrimonialSaidaId,
        contaResultadoId: config.contaResultadoSaidaId,
        dataEmissao,
        criadoPor: aprovadoPor,
        modo: temDuplicata ? 'explicito' : 'unico',
        valor: nota.valorTotal,
        quantidadeParcelas: temDuplicata ? parcelasExplicitas.length : 1,
        primeiroVencimento: temDuplicata ? parcelasExplicitas[0].dataVencimento : dataEmissao,
        intervaloDias: 0,
        parcelasExplicitas: temDuplicata ? parcelasExplicitas : undefined,
      });
    }

    await this.repositorio.marcarAprovada(id, aprovadoPor, contaPagarId, contaReceberId);

    await this.auditoria.registrar({
      usuarioId: aprovadoPor,
      empresaId,
      acao: 'APROVAR_NOTA_FISCAL',
      recurso: `notas_fiscais:${id}`,
      dadosNovos: { contaPagarId, contaReceberId },
    });

    return { contaPagarId, contaReceberId };
  }

  private descricao(nota: NotaFiscalDetalhe): string {
    const contraparte = nota.direcao === 'entrada' ? nota.emitenteNome : nota.destinatarioNome ?? 'Consumidor final';
    return `NF${nota.modelo === '65' ? 'Ce' : 'e'} nº${nota.numero}/${nota.serie} -- ${contraparte}`;
  }
}
