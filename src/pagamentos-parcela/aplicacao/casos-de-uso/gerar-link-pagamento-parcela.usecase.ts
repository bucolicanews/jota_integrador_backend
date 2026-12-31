import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CLIENTES_REPOSITORIO, ClientesRepositorioPort } from '../../../clientes/aplicacao/portas/clientes-repositorio.port';
import {
  CONTAS_RECEBER_REPOSITORIO,
  ContasReceberRepositorioPort,
} from '../../../contas-a-receber/aplicacao/portas/contas-receber-repositorio.port';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { validarValorLinkPagamento } from '../../dominio/link-pagamento-parcela';
import {
  LINKS_PAGAMENTO_PARCELA_REPOSITORIO,
  LinkPagamentoParcela,
  LinksPagamentoParcelaRepositorioPort,
} from '../portas/links-pagamento-parcela-repositorio.port';

export interface DadosGerarLinkPagamento {
  empresaId: string;
  parcelaId: string;
  criadoPor: string;
}

export interface ResultadoGerarLinkPagamento {
  link: LinkPagamentoParcela;
  urlPublica: string;
}

/**
 * Cria o link de pagamento (sem escolher método nem falar com a PagBank ainda) -- só
 * valida que a parcela/empresa/cliente estão prontos pra receber. O cliente final abre
 * `urlPublica` (/pagar/:token, sem login) e escolhe PIX ou cartão lá
 * (EfetivarPagamentoLinkPublicoUseCase, que aí sim cria a ordem PagBank com split).
 * Mesmo mecanismo já em produção em honorários/créditos-avulsos/assinatura-créditos/
 * licença atacado, agora pra QUALQUER empresa credora (contador cobrando cliente dele,
 * empresa-cliente cobrando o próprio cliente, ou admin cobrando cliente direto da
 * plataforma).
 */
@Injectable()
export class GerarLinkPagamentoParcelaUseCase {
  constructor(
    @Inject(CONTAS_RECEBER_REPOSITORIO) private readonly contasReceberRepositorio: ContasReceberRepositorioPort,
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(CLIENTES_REPOSITORIO) private readonly clientesRepositorio: ClientesRepositorioPort,
    @Inject(LINKS_PAGAMENTO_PARCELA_REPOSITORIO)
    private readonly linksRepositorio: LinksPagamentoParcelaRepositorioPort,
    private readonly config: ConfigService,
  ) {}

  async executar(dados: DadosGerarLinkPagamento): Promise<ResultadoGerarLinkPagamento> {
    const parcela = await this.contasReceberRepositorio.obterParcela(dados.parcelaId);
    if (!parcela || parcela.empresaId !== dados.empresaId) {
      throw new NotFoundException('Parcela não encontrada');
    }
    if (parcela.cancelada || parcela.status === 'cancelada') {
      throw new BadRequestException('Parcela cancelada não pode gerar link de pagamento');
    }
    if (parcela.status === 'recebida') {
      throw new BadRequestException('Parcela já está totalmente recebida');
    }

    const restante = Math.round((parcela.valorParcela - parcela.valorRecebido) * 100) / 100;
    try {
      validarValorLinkPagamento(restante);
    } catch (erro) {
      throw new BadRequestException((erro as Error).message);
    }

    const conta = await this.contasReceberRepositorio.obterPorId(parcela.contaReceberId);
    if (!conta) throw new NotFoundException('Conta a receber não encontrada');

    const empresa = await this.empresasRepositorio.buscarPorId(dados.empresaId);
    if (!empresa) throw new NotFoundException('Empresa não encontrada');

    // Nunca mostrar opção de link se a conta/banco da empresa não estiverem prontos
    // (docs/SEGURANCA.md §7: gating no backend, não só no frontend) -- sem banco_pagbank_id
    // o webhook não teria onde lançar o recebimento depois.
    if (!empresa.pagbankAccountId) {
      throw new BadRequestException('Cadastre a conta PagBank da empresa antes de gerar link de pagamento com split real');
    }
    if (!empresa.bancoPagbankId && !empresa.contaContabilPagbankId) {
      throw new BadRequestException('Escolha o destino de recebimento (banco ou conta do Plano de Contas) da empresa antes de gerar o link');
    }

    if (!conta.clienteId) {
      throw new BadRequestException('Esta conta a receber não tem um cliente cadastrado -- cadastre o cliente (com CPF/CNPJ e e-mail) antes de gerar o link');
    }
    const cliente = await this.clientesRepositorio.obterPorId(conta.clienteId);
    if (!cliente || !cliente.documento || !cliente.email) {
      throw new BadRequestException('O cliente desta conta a receber precisa ter CPF/CNPJ e e-mail cadastrados antes de gerar o link');
    }

    const link = await this.linksRepositorio.criar({
      parcelaId: dados.parcelaId,
      empresaId: dados.empresaId,
      clienteId: cliente.id,
      valor: restante,
      criadoPor: dados.criadoPor,
    });

    // Mesma origem que gerarLinkAcesso (auth) usa -- único frontend desta API.
    const base = this.config.getOrThrow<string>('APP_ALLOWED_ORIGINS').split(',')[0].trim().replace(/\/+$/, '');
    return { link, urlPublica: `${base}/pagar/${link.tokenPagamento}` };
  }
}
