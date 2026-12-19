import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EmailLinkPagamentoService } from '../../../common/email/email-link-pagamento.service';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { PLANOS_REPOSITORIO, PlanosRepositorioPort } from '../../../planos/aplicacao/portas/planos-repositorio.port';
import {
  PAGAMENTOS_ASSINATURA_CREDITOS_REPOSITORIO,
  PagamentosAssinaturaCreditosRepositorioPort,
} from '../portas/pagamentos-assinatura-creditos-repositorio.port';

/** Manda pro cliente o link de `/minha-assinatura` (self-service, ele já tem login da própria empresa) pra escolher PIX/cartão e pagar a intenção criada pelo contador. */
@Injectable()
export class EnviarEmailLinkPagamentoAssinaturaUseCase {
  constructor(
    @Inject(PAGAMENTOS_ASSINATURA_CREDITOS_REPOSITORIO) private readonly pagamentosRepositorio: PagamentosAssinaturaCreditosRepositorioPort,
    @Inject(PLANOS_REPOSITORIO) private readonly planosRepositorio: PlanosRepositorioPort,
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    private readonly config: ConfigService,
    private readonly emailService: EmailLinkPagamentoService,
  ) {}

  async executar(empresaId: string, pagamentoId: string, email: string): Promise<void> {
    const pagamento = await this.pagamentosRepositorio.buscarPorId(pagamentoId);
    if (!pagamento || pagamento.empresaId !== empresaId) {
      throw new NotFoundException('Pagamento não encontrado');
    }
    if (pagamento.status !== 'pendente') {
      throw new BadRequestException('Este pagamento não está mais pendente');
    }

    const [plano, empresa] = await Promise.all([
      this.planosRepositorio.buscarPorId(pagamento.planoId),
      this.empresasRepositorio.buscarPorId(empresaId),
    ]);

    const base = this.config.get<string>('FRONTEND_BASE_URL') ?? 'https://painel.jotaempresas.com';
    const link = `${base}/minha-assinatura`;

    await this.emailService.enviarLinkPagamento({
      email,
      empresaRazaoSocial: empresa?.razaoSocial ?? '',
      planoNome: plano?.nome ?? 'Plano',
      valorTotal: pagamento.valorTotal,
      link,
    });
  }
}
