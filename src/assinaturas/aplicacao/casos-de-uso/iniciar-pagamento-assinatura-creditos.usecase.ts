import { BadRequestException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfiguracaoSplitPagBank, PagbankConfigService } from '../../../common/pagbank/pagbank-config.service';
import { Contador, CONTADORES_REPOSITORIO, ContadoresRepositorioPort } from '../../../contadores/aplicacao/portas/contadores-repositorio.port';
import { Empresa, EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import {
  PLANOS_REVENDA_CREDITOS_REPOSITORIO,
  PlanosRevendaCreditosRepositorioPort,
} from '../../../planos-revenda-creditos/aplicacao/portas/planos-revenda-creditos-repositorio.port';
import { Plano, PLANOS_REPOSITORIO, PlanosRepositorioPort } from '../../../planos/aplicacao/portas/planos-repositorio.port';
import { planoExpirado } from '../../../planos/dominio/plano';
import {
  PAGAMENTOS_ASSINATURA_CREDITOS_REPOSITORIO,
  PagamentoAssinaturaCredito,
  PagamentosAssinaturaCreditosRepositorioPort,
} from '../portas/pagamentos-assinatura-creditos-repositorio.port';

export interface DadosIniciarPagamentoAssinaturaCreditos {
  contadorId: string;
  empresaId: string;
  planoId: string;
  /**
   * Ausente = "cliente paga depois" SEM escolher método ainda -- cria só a intenção
   * (pagamento pendente, sem ordem PagBank), o cliente escolhe PIX/cartão depois na
   * própria página dele (ver EscolherMetodoPagamentoAssinaturaUseCase). Só vale quando
   * `pagoPeloContador` é false/ausente -- o contador sempre escolhe o método na hora.
   */
  metodo?: 'pix' | 'cartao';
  /** Obrigatório quando metodo='cartao' -- PagSeguro.encryptCard() no navegador, nunca número/CVV em texto puro. */
  cardEncrypted?: string;
  installments?: number;
  /** Obrigatório quando `metodo` é informado (exigido pela PagBank pra montar a ordem). */
  customerEmail?: string;
  customerTelefoneE164: string | null;
  /**
   * true = o próprio CONTADOR está pagando (cobra só plano.preco, o custo real da Jota --
   * ele nunca paga a própria margem de revenda pra si mesmo). false/ausente = cobrança pro
   * CLIENTE (cobra planoRevenda.valorVenda, preço de venda completo, contador fica com a
   * margem via split). Default false preserva o comportamento de sempre.
   */
  pagoPeloContador?: boolean;
}

export interface ResultadoIniciarPagamentoAssinaturaCreditos {
  pagamentoId: string;
  pixCode: string | null;
  pixQrUrl: string | null;
}

export interface DadosEscolhaMetodoPagamento {
  metodo: 'pix' | 'cartao';
  cardEncrypted?: string;
  installments?: number;
  customerEmail: string;
  customerTelefoneE164: string | null;
}

function telefoneParaPagBank(telefoneE164: string | null): { country: string; area: string; number: string; type: 'MOBILE' }[] | undefined {
  if (!telefoneE164) return undefined;
  const digitos = telefoneE164.replace(/\D/g, '');
  if (digitos.length < 12) return undefined; // +55(2) + DDD(2) + número(8/9)
  return [{ country: digitos.slice(0, 2), area: digitos.slice(2, 4), number: digitos.slice(4), type: 'MOBILE' }];
}

/**
 * Inicia a cobrança PIX/cartão com split (plataforma fica com plano.preco, contador com a
 * margem do plano de revenda dele) da assinatura de créditos SERPRO da empresa. A
 * assinatura SÓ fica ativa/creditada quando o webhook confirmar o pagamento
 * (ProcessarWebhookPagbankCreditosUseCase) -- aqui só cria a "intenção de pagar" (ou, se
 * `metodo` vier junto, já cria a ordem PagBank na mesma chamada). Mesmo desenho de
 * IniciarPagamentoAtivacaoLicencaUseCase.
 */
@Injectable()
export class IniciarPagamentoAssinaturaCreditosUseCase {
  private readonly logger = new Logger(IniciarPagamentoAssinaturaCreditosUseCase.name);

  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(PLANOS_REPOSITORIO) private readonly planosRepositorio: PlanosRepositorioPort,
    @Inject(PLANOS_REVENDA_CREDITOS_REPOSITORIO) private readonly planosRevendaRepositorio: PlanosRevendaCreditosRepositorioPort,
    @Inject(CONTADORES_REPOSITORIO) private readonly contadoresRepositorio: ContadoresRepositorioPort,
    @Inject(PAGAMENTOS_ASSINATURA_CREDITOS_REPOSITORIO) private readonly pagamentosRepositorio: PagamentosAssinaturaCreditosRepositorioPort,
    private readonly pagbankConfig: PagbankConfigService,
  ) {}

  async executar(dados: DadosIniciarPagamentoAssinaturaCreditos): Promise<ResultadoIniciarPagamentoAssinaturaCreditos> {
    if (dados.metodo === 'cartao' && !dados.cardEncrypted) {
      throw new BadRequestException('cardEncrypted é obrigatório pra pagamento com cartão');
    }
    if (dados.metodo && !dados.customerEmail) {
      throw new BadRequestException('customerEmail é obrigatório pra criar a ordem de pagamento');
    }
    if (!dados.metodo && dados.pagoPeloContador) {
      throw new BadRequestException('Contador pagando precisa escolher o método na hora');
    }

    const pertence = await this.empresasRepositorio.pertenceAoContador(dados.empresaId, dados.contadorId);
    if (!pertence) {
      throw new NotFoundException('Empresa não encontrada na sua carteira');
    }

    const plano = await this.planosRepositorio.buscarPorId(dados.planoId);
    if (!plano || !plano.ativo) {
      throw new NotFoundException('Plano não encontrado ou não está mais disponível');
    }
    if (planoExpirado(plano.dataValidade)) {
      throw new BadRequestException('Plano expirado -- não é possível assinar');
    }

    const planoRevenda = await this.planosRevendaRepositorio.obterAtivoPorContadorEPlano(dados.contadorId, dados.planoId);
    if (!planoRevenda) {
      throw new BadRequestException('Cadastre seu plano de revenda deste plano antes de cobrar a empresa');
    }

    const contador = await this.contadoresRepositorio.buscarPorId(dados.contadorId);
    if (!contador) {
      throw new NotFoundException('Contador não encontrado');
    }
    // Quando o contador paga pra si mesmo, 100% vai pra plataforma (sem split nenhum) --
    // não precisa da própria conta PagBank cadastrada pra isso.
    if (!dados.pagoPeloContador && !contador.pagbankAccountId) {
      throw new BadRequestException('Cadastre sua conta PagBank antes de vender com cobrança real');
    }

    const configuracaoSplit = await this.pagbankConfig.obterConfiguracaoSplit('assinatura-creditos');
    if (!configuracaoSplit.splitHabilitado) {
      throw new BadRequestException('Pagamentos com split estão temporariamente indisponíveis -- ative o plano manualmente enquanto isso');
    }
    if (!configuracaoSplit.platformAccountId) {
      throw new BadRequestException('Conta PagBank da plataforma não configurada -- contate o suporte');
    }

    const pendenteExistente = await this.pagamentosRepositorio.obterPendentePorEmpresa(dados.empresaId);
    if (pendenteExistente) {
      throw new BadRequestException('Já existe um pagamento pendente pra esta empresa');
    }

    const empresa = await this.empresasRepositorio.buscarPorId(dados.empresaId);
    if (!empresa) {
      throw new NotFoundException('Empresa não encontrada');
    }

    // Contador pagando pra si mesmo: cobra só o custo real (plano.preco), nunca a própria
    // margem de revenda -- ele não "vende" pra si. Cliente pagando (padrão): cobra o preço
    // de venda completo, contador fica com a margem via split (comportamento de sempre).
    const valorTotal = dados.pagoPeloContador ? plano.preco : planoRevenda.valorVenda;
    const platformAmount = plano.preco;
    const sellerAmount = dados.pagoPeloContador ? 0 : valorTotal - platformAmount; // resto fica com o contador, absorve arredondamento

    const pagamento = await this.pagamentosRepositorio.criar({
      contadorId: dados.contadorId,
      empresaId: dados.empresaId,
      planoId: dados.planoId,
      planoRevendaId: planoRevenda.id,
      valorTotal,
      platformAmount,
      sellerAmount,
      metodo: dados.metodo ?? null,
    });

    if (!dados.metodo) {
      // Intenção pura -- o cliente escolhe o método depois (link/e-mail), nenhuma ordem
      // PagBank existe ainda. Ver EscolherMetodoPagamentoAssinaturaUseCase.
      return { pagamentoId: pagamento.id, pixCode: null, pixQrUrl: null };
    }

    return this.criarOrdemPagBank(
      pagamento,
      plano,
      contador,
      empresa,
      { metodo: dados.metodo, cardEncrypted: dados.cardEncrypted, installments: dados.installments, customerEmail: dados.customerEmail!, customerTelefoneE164: dados.customerTelefoneE164 },
      configuracaoSplit,
      Boolean(dados.pagoPeloContador),
    );
  }

  /**
   * Cria a ordem PagBank de verdade (PIX ou cartão) pro pagamento já existente -- usado
   * tanto pelo fluxo de 1 passo acima (método escolhido na criação) quanto pelo fluxo de 2
   * passos do EscolherMetodoPagamentoAssinaturaUseCase (intenção criada antes, método
   * escolhido pelo cliente depois). `pagamento.sellerAmount`/`platformAmount` já estão
   * congelados desde a criação da intenção -- nunca recalculados aqui.
   */
  async criarOrdemPagBank(
    pagamento: PagamentoAssinaturaCredito,
    plano: Plano,
    contador: Contador,
    empresa: Empresa,
    dados: DadosEscolhaMetodoPagamento,
    configuracaoSplit: ConfiguracaoSplitPagBank,
    pagoPeloContador: boolean,
  ): Promise<ResultadoIniciarPagamentoAssinaturaCreditos> {
    if (dados.metodo === 'cartao' && !dados.cardEncrypted) {
      throw new BadRequestException('cardEncrypted é obrigatório pra pagamento com cartão');
    }

    const { client, webhookUrl, platformAccountId } = configuracaoSplit;
    const valorTotalCentavos = Math.round(pagamento.valorTotal * 100);
    const platformAmountCentavos = Math.round(pagamento.platformAmount * 100);
    const sellerAmountCentavos = valorTotalCentavos - platformAmountCentavos;

    // PagBank exige NO MÍNIMO 2 receivers quando `splits` é informado -- um receiver único
    // só pode vir via AUSÊNCIA do campo, nunca via array de 1 (ver memória
    // feedback_pagbank_split_minimo_2_receivers). A ordem nasce na conta da PLATAFORMA
    // (token usado pra criar): se sobrar só o receiver da plataforma (sem margem pro
    // contador, venda==custo), omitir é seguro -- o valor já ficaria lá mesmo. Se sobrasse
    // só o do contador (platformAmount<=0, não deveria acontecer num plano de verdade),
    // omitir desviaria 100% pra Jota -- bloqueia em vez de arriscar.
    // Exceção: se a conta PagBank do contador É a mesma da plataforma ("Each split
    // receiver must be informed only once" real em produção), não tem split de verdade --
    // omitir é seguro (mesma conta, dinheiro cai lá de qualquer jeito).
    const mesmaContaPagBank = contador.pagbankAccountId === platformAccountId;
    const somenteContadorSobraria = sellerAmountCentavos > 0 && platformAmountCentavos <= 0;
    if (!pagoPeloContador && !mesmaContaPagBank && somenteContadorSobraria) {
      throw new BadRequestException('Preço do plano configurado em 0 -- não sobra nada pra plataforma receber. Ajuste o plano antes de cobrar.');
    }
    const omitirSplit = pagoPeloContador || sellerAmountCentavos <= 0 || mesmaContaPagBank;

    const params = {
      reference_id: `ASSINATURA_${pagamento.id}`,
      valor_centavos: valorTotalCentavos,
      customer: {
        name: empresa.razaoSocial,
        email: dados.customerEmail,
        tax_id: empresa.cnpj.replace(/\D/g, ''),
        phones: telefoneParaPagBank(dados.customerTelefoneE164),
      },
      itens: [{ name: `Assinatura: ${plano.nome}`, quantity: 1, unit_amount: valorTotalCentavos }],
      webhook_url: webhookUrl,
      ...(omitirSplit
        ? {}
        : {
            splits: {
              method: 'FIXED' as const,
              receivers: [
                { account: { id: contador.pagbankAccountId as string }, amount: { value: sellerAmountCentavos } },
                { account: { id: platformAccountId as string }, amount: { value: platformAmountCentavos } },
              ],
            },
          }),
    };

    let resposta: any;
    try {
      resposta =
        dados.metodo === 'cartao'
          ? await client.criarOrdemCartao({ ...params, cardEncrypted: dados.cardEncrypted!, installments: dados.installments })
          : await client.criarOrdemPix(params);
    } catch (erro) {
      // Marca falhou antes de propagar -- senão o pagamento fica 'pendente' pra sempre
      // (índice único de 1 pendente por empresa bloquearia qualquer nova tentativa).
      await this.pagamentosRepositorio.marcarFalhou(pagamento.id);
      this.logger.error(`Falha ao criar ordem PagBank (pagamento=${pagamento.id}): ${(erro as Error).message}`);
      throw new BadRequestException((erro as Error).message ?? 'Falha ao processar o pagamento na PagBank');
    }

    await this.pagamentosRepositorio.definirMetodo(pagamento.id, dados.metodo);

    const charge = resposta?.charges?.[0];
    const pixCode: string | null = charge?.qr_code?.text ?? null;
    const pixQrUrl: string | null = charge?.links?.find((l: any) => l.rel === 'QRCODE.PNG')?.href ?? null;

    await this.pagamentosRepositorio.definirDadosPix(pagamento.id, { pagbankOrderId: resposta.id, pixCode, pixQrUrl });

    // Cartão processa síncrono (capture:true) -- se já veio DECLINED, avisa na hora em vez
    // de deixar o usuário esperando um webhook que só confirmaria o óbvio (mesmo
    // tratamento de IniciarCompraCreditoAvulsoUseCase).
    if (charge?.status === 'DECLINED') {
      await this.pagamentosRepositorio.marcarFalhou(pagamento.id);
      const motivo = charge?.payment_response?.message ?? 'Cartão recusado';
      throw new BadRequestException(`Pagamento recusado: ${motivo}`);
    }

    return { pagamentoId: pagamento.id, pixCode, pixQrUrl };
  }
}
