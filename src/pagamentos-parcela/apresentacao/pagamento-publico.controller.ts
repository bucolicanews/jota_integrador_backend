import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { PagbankConfigService } from '../../common/pagbank/pagbank-config.service';
import { EfetivarPagamentoLinkPublicoUseCase, ResultadoEfetivarPagamentoLinkPublico } from '../aplicacao/casos-de-uso/efetivar-pagamento-link-publico.usecase';
import { LinkPagamentoPublico, ObterLinkPagamentoPublicoUseCase } from '../aplicacao/casos-de-uso/obter-link-pagamento-publico.usecase';
import { EfetivarPagamentoLinkDto } from './dto/efetivar-pagamento-link.dto';

/**
 * Superfície PÚBLICA de propósito -- sem SupabaseAuthGuard/PapeisGuard/PermissoesGuard,
 * cliente final paga sem ter conta no sistema. Busca SEMPRE por token opaco
 * (links_pagamento_parcela.token_pagamento), nunca por id cru.
 *
 * SEM throttle restrito na classe de propósito (ao contrário de AssinaturaPublicaController):
 * a página faz polling de `GET :token` a cada poucos segundos enquanto aguarda confirmação
 * do PIX (ver onVerificarPix em FormularioCheckoutPagbank) -- um limite de 5-10/min
 * derrubaria a própria página no uso normal. Fica só no default global (100/min,
 * app.module.ts). Só `POST :token/efetivar` (cria ordem PagBank de verdade) ganha throttle
 * próprio, mais restrito -- é a ação que importa limitar contra brute-force/abuso.
 */
@Controller('pagamento-publico')
export class PagamentoPublicoController {
  constructor(
    private readonly obterLinkPagamentoPublico: ObterLinkPagamentoPublicoUseCase,
    private readonly efetivarPagamentoLinkPublico: EfetivarPagamentoLinkPublicoUseCase,
    private readonly pagbankConfig: PagbankConfigService,
  ) {}

  @Get(':token')
  async obter(@Param('token') token: string): Promise<LinkPagamentoPublico> {
    return this.obterLinkPagamentoPublico.executar(token);
  }

  @Post(':token/efetivar')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async efetivar(@Param('token') token: string, @Body() dto: EfetivarPagamentoLinkDto): Promise<ResultadoEfetivarPagamentoLinkPublico> {
    return this.efetivarPagamentoLinkPublico.executar({
      token,
      metodo: dto.metodo,
      cardEncrypted: dto.cardEncrypted,
      installments: dto.installments,
    });
  }

  /**
   * Mesma chave pública de ChavePublicaCartaoController, só sem exigir login --
   * literalmente pública (RSA da PagBank), a página /pagar/:token precisa dela pra
   * criptografar o cartão no navegador (PagSeguro.encryptCard()) antes de mandar aqui.
   */
  @Get('config/chave-publica-cartao')
  async chavePublicaCartao(): Promise<{ publicKey: string }> {
    const { client } = await this.pagbankConfig.obterConfiguracaoSplit();
    const publicKey = await client.obterChavePublicaCartao();
    return { publicKey };
  }
}
