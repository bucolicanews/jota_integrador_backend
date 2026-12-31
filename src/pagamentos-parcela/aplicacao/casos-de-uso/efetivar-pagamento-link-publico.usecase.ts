import { BadRequestException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { CLIENTES_REPOSITORIO, ClientesRepositorioPort } from '../../../clientes/aplicacao/portas/clientes-repositorio.port';
import { CONTAS_RECEBER_REPOSITORIO, ContasReceberRepositorioPort } from '../../../contas-a-receber/aplicacao/portas/contas-receber-repositorio.port';
import { PagbankConfigService } from '../../../common/pagbank/pagbank-config.service';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import {
  LINKS_PAGAMENTO_PARCELA_REPOSITORIO,
  LinksPagamentoParcelaRepositorioPort,
} from '../portas/links-pagamento-parcela-repositorio.port';

export interface DadosEfetivarPagamentoLinkPublico {
  token: string;
  metodo: 'pix' | 'cartao';
  /** Obrigatório quando metodo='cartao' -- PagSeguro.encryptCard() no navegador, nunca número/CVV em texto puro. */
  cardEncrypted?: string;
  installments?: number;
}

export interface ResultadoEfetivarPagamentoLinkPublico {
  pixCode: string | null;
  pixQrUrl: string | null;
}

/**
 * Endpoint público (sem usuário autenticado, token opaco) -- cliente final escolhe o
 * método de pagamento na própria página (/pagar/:token) e É AQUI que a ordem PagBank
 * nasce de verdade (GerarLinkPagamentoParcelaUseCase só cria o link, sem método nem
 * ordem). Mesma lógica de split/sanitização que já existia antes dessa separação.
 */
@Injectable()
export class EfetivarPagamentoLinkPublicoUseCase {
  private readonly logger = new Logger(EfetivarPagamentoLinkPublicoUseCase.name);

  constructor(
    @Inject(LINKS_PAGAMENTO_PARCELA_REPOSITORIO) private readonly linksRepositorio: LinksPagamentoParcelaRepositorioPort,
    @Inject(CONTAS_RECEBER_REPOSITORIO) private readonly contasReceberRepositorio: ContasReceberRepositorioPort,
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(CLIENTES_REPOSITORIO) private readonly clientesRepositorio: ClientesRepositorioPort,
    private readonly pagbankConfig: PagbankConfigService,
  ) {}

  async executar(dados: DadosEfetivarPagamentoLinkPublico): Promise<ResultadoEfetivarPagamentoLinkPublico> {
    if (dados.metodo === 'cartao' && !dados.cardEncrypted) {
      throw new BadRequestException('cardEncrypted é obrigatório pra pagamento com cartão');
    }

    const link = await this.linksRepositorio.buscarPorToken(dados.token);
    if (!link) throw new NotFoundException('Link de pagamento não encontrado');
    if (link.status !== 'pendente') {
      throw new BadRequestException(`Este link não está mais disponível pra pagamento (status: ${link.status})`);
    }

    const parcela = await this.contasReceberRepositorio.obterParcela(link.parcelaId);
    if (!parcela || parcela.cancelada || parcela.status === 'cancelada') {
      throw new BadRequestException('A cobrança referente a este link foi cancelada');
    }
    if (parcela.status === 'recebida') {
      throw new BadRequestException('Esta parcela já foi paga por outro meio');
    }

    const conta = await this.contasReceberRepositorio.obterPorId(parcela.contaReceberId);
    if (!conta) throw new NotFoundException('Conta a receber não encontrada');

    const empresa = await this.empresasRepositorio.buscarPorId(link.empresaId);
    if (!empresa?.pagbankAccountId) throw new NotFoundException('Empresa não encontrada');

    const cliente = link.clienteId ? await this.clientesRepositorio.obterPorId(link.clienteId) : null;
    if (!cliente?.documento || !cliente.email) {
      throw new BadRequestException('Cadastro do cliente incompleto -- contate quem te enviou este link');
    }

    const { client, webhookUrl, splitHabilitado, platformAccountId } = await this.pagbankConfig.obterConfiguracaoSplit(
      'parcelas-contas-receber',
    );
    if (!splitHabilitado) {
      throw new BadRequestException('Pagamentos estão temporariamente indisponíveis -- tente novamente mais tarde');
    }
    if (!platformAccountId) {
      throw new BadRequestException('Pagamento indisponível no momento -- contate quem te enviou este link');
    }

    const valorTotalCentavos = Math.round(link.valor * 100);
    const comissaoValorCentavos = Math.round(link.comissaoValor * 100);
    const sellerAmountCentavos = valorTotalCentavos - comissaoValorCentavos; // resto fica com a empresa, absorve arredondamento

    // PagBank rejeita receiver com amount zerado ("must be positive and non-zero") E
    // rejeita splits com 1 receiver só ("At least two receivers...", ver memória
    // feedback_pagbank_split_minimo_2_receivers) -- os dois acontecem juntos se a
    // comissão configurada for 0%. A ordem nasce na conta da PLATAFORMA (token usado pra
    // criar, ver PagbankConfigService) -- se sobrar só o receiver da empresa, NUNCA dá
    // pra simplesmente omitir `splits` (100% cairia na Jota, não na empresa, desviando
    // dinheiro de verdade). Bloqueia de propósito em vez de arriscar isso.
    //
    // Exceção: quando a empresa credora É a própria Jota (tipo='interna_plataforma'), a
    // conta PagBank dela já É a mesma conta da plataforma ("Each split receiver must be
    // informed only once" real em produção -- ACCO_xxx repetido nos dois receivers). Não
    // tem split de verdade pra fazer: as duas "partes" são a mesma conta, então omitir é
    // seguro (o dinheiro cai lá de qualquer jeito, não tem terceiro dono nenhum).
    const mesmaContaPagBank = empresa.pagbankAccountId === platformAccountId;
    if (!mesmaContaPagBank) {
      if (sellerAmountCentavos <= 0) {
        throw new BadRequestException('Comissão da plataforma configurada em 100% do valor -- não sobra nada pra empresa receber. Ajuste a comissão antes de gerar o link.');
      }
      if (comissaoValorCentavos <= 0) {
        throw new BadRequestException('Comissão da plataforma está configurada em 0% -- gerar link com split exige uma comissão maior que zero. Ajuste a configuração antes de gerar o link.');
      }
    }

    const params = {
      reference_id: `LINK_PARCELA_${link.id}`,
      valor_centavos: valorTotalCentavos,
      customer: {
        name: cliente.razaoSocial || cliente.nome,
        email: cliente.email,
        tax_id: cliente.documento.replace(/\D/g, ''),
        phones: telefoneParaPagBank(cliente.telefone),
      },
      itens: [{ name: `${conta.descricao} -- parcela ${parcela.numeroParcela}`, quantity: 1, unit_amount: valorTotalCentavos }],
      webhook_url: webhookUrl,
      ...(mesmaContaPagBank
        ? {}
        : {
            splits: {
              method: 'FIXED' as const,
              receivers: [
                { account: { id: empresa.pagbankAccountId }, amount: { value: sellerAmountCentavos } },
                { account: { id: platformAccountId }, amount: { value: comissaoValorCentavos } },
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
      // Marca falhou antes de propagar -- não deixa o link 'pendente' sem nenhuma ordem
      // PagBank associada (mesmo tratamento das outras cobranças com split).
      await this.linksRepositorio.marcarFalhou(link.id);
      this.logger.error(`Falha ao criar ordem PagBank (link=${link.id}): ${(erro as Error).message}`);
      throw new BadRequestException((erro as Error).message ?? 'Não foi possível processar o pagamento -- tente novamente em instantes');
    }

    const charge = resposta?.charges?.[0];
    const pixCode: string | null = charge?.qr_code?.text ?? null;
    const pixQrUrl: string | null = charge?.links?.find((l: any) => l.rel === 'QRCODE.PNG')?.href ?? null;

    await this.linksRepositorio.definirMetodoEDadosPix(link.id, { metodo: dados.metodo, pagbankOrderId: resposta.id, pixCode, pixQrUrl });

    if (charge?.status === 'DECLINED') {
      await this.linksRepositorio.marcarFalhou(link.id);
      const motivo = charge?.payment_response?.message ?? 'Cartão recusado';
      throw new BadRequestException(`Pagamento recusado: ${motivo}`);
    }

    return { pixCode, pixQrUrl };
  }
}

function telefoneParaPagBank(telefone: string | null): { country: string; area: string; number: string; type: 'MOBILE' }[] | undefined {
  const digitos = (telefone ?? '').replace(/\D/g, '');
  if (digitos.length < 10) return undefined;
  const comDdi = digitos.length <= 11 ? `55${digitos}` : digitos;
  if (comDdi.length < 12) return undefined;
  return [{ country: comDdi.slice(0, 2), area: comDdi.slice(2, 4), number: comDdi.slice(4), type: 'MOBILE' }];
}
