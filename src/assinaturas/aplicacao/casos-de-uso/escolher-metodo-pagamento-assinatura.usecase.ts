import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { PagbankConfigService } from '../../../common/pagbank/pagbank-config.service';
import { CONTADORES_REPOSITORIO, ContadoresRepositorioPort } from '../../../contadores/aplicacao/portas/contadores-repositorio.port';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { PLANOS_REPOSITORIO, PlanosRepositorioPort } from '../../../planos/aplicacao/portas/planos-repositorio.port';
import {
  IniciarPagamentoAssinaturaCreditosUseCase,
  ResultadoIniciarPagamentoAssinaturaCreditos,
} from './iniciar-pagamento-assinatura-creditos.usecase';
import {
  PAGAMENTOS_ASSINATURA_CREDITOS_REPOSITORIO,
  PagamentosAssinaturaCreditosRepositorioPort,
} from '../portas/pagamentos-assinatura-creditos-repositorio.port';

export interface DadosEscolherMetodoPagamentoAssinatura {
  empresaId: string;
  pagamentoId: string;
  metodo: 'pix' | 'cartao';
  cardEncrypted?: string;
  installments?: number;
  customerEmail: string;
  customerTelefoneE164: string | null;
}

/**
 * 2º passo de "cliente paga depois": o contador já criou a intenção (sem método, ver
 * IniciarPagamentoAssinaturaCreditosUseCase) e mandou o link/e-mail pro cliente -- aqui é
 * ONDE o cliente (logado como EMPRESARIO_DONO/OPERADOR_EMPRESA da própria conta) escolhe
 * PIX ou cartão e a ordem PagBank nasce de verdade. Reusa o mesmo split/validação de
 * IniciarPagamentoAssinaturaCreditosUseCase.criarOrdemPagBank -- nunca duplica a lógica de
 * splits/receivers.
 */
@Injectable()
export class EscolherMetodoPagamentoAssinaturaUseCase {
  constructor(
    @Inject(PAGAMENTOS_ASSINATURA_CREDITOS_REPOSITORIO) private readonly pagamentosRepositorio: PagamentosAssinaturaCreditosRepositorioPort,
    @Inject(PLANOS_REPOSITORIO) private readonly planosRepositorio: PlanosRepositorioPort,
    @Inject(CONTADORES_REPOSITORIO) private readonly contadoresRepositorio: ContadoresRepositorioPort,
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    private readonly pagbankConfig: PagbankConfigService,
    private readonly iniciarPagamento: IniciarPagamentoAssinaturaCreditosUseCase,
  ) {}

  async executar(dados: DadosEscolherMetodoPagamentoAssinatura): Promise<ResultadoIniciarPagamentoAssinaturaCreditos> {
    if (dados.metodo === 'cartao' && !dados.cardEncrypted) {
      throw new BadRequestException('cardEncrypted é obrigatório pra pagamento com cartão');
    }

    const pagamento = await this.pagamentosRepositorio.buscarPorId(dados.pagamentoId);
    if (!pagamento || pagamento.empresaId !== dados.empresaId) {
      throw new NotFoundException('Pagamento não encontrado');
    }
    if (pagamento.status !== 'pendente') {
      throw new BadRequestException('Este pagamento já foi processado ou cancelado');
    }
    if (pagamento.pagbankOrderId || pagamento.metodo) {
      throw new BadRequestException('O método de pagamento já foi escolhido pra este link');
    }

    const [plano, contador, empresa] = await Promise.all([
      this.planosRepositorio.buscarPorId(pagamento.planoId),
      this.contadoresRepositorio.buscarPorId(pagamento.contadorId),
      this.empresasRepositorio.buscarPorId(dados.empresaId),
    ]);
    if (!plano || !contador || !empresa) {
      throw new NotFoundException('Dados do pagamento não encontrados');
    }

    const configuracaoSplit = await this.pagbankConfig.obterConfiguracaoSplit('assinatura-creditos');
    if (!configuracaoSplit.splitHabilitado) {
      throw new BadRequestException('Pagamentos com split estão temporariamente indisponíveis -- avise seu contador');
    }
    if (!configuracaoSplit.platformAccountId) {
      throw new BadRequestException('Conta PagBank da plataforma não configurada -- contate o suporte');
    }

    // Este fluxo existe só pro caso "cliente paga depois" (intenção sempre criada com
    // pagoPeloContador=false) -- nunca o contador pagando pra si mesmo.
    return this.iniciarPagamento.criarOrdemPagBank(
      pagamento,
      plano,
      contador,
      empresa,
      {
        metodo: dados.metodo,
        cardEncrypted: dados.cardEncrypted,
        installments: dados.installments,
        customerEmail: dados.customerEmail,
        customerTelefoneE164: dados.customerTelefoneE164,
      },
      configuracaoSplit,
      false,
    );
  }
}
