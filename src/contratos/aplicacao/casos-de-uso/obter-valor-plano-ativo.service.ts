import { Inject, Injectable } from '@nestjs/common';
import { ASSINATURAS_REPOSITORIO, AssinaturasRepositorioPort } from '../../../assinaturas/aplicacao/portas/assinaturas-repositorio.port';
import { PLANOS_REPOSITORIO, PlanosRepositorioPort } from '../../../planos/aplicacao/portas/planos-repositorio.port';
import { PLANOS_REVENDA_CREDITOS_REPOSITORIO, PlanosRevendaCreditosRepositorioPort } from '../../../planos-revenda-creditos/aplicacao/portas/planos-revenda-creditos-repositorio.port';

/**
 * Compartilhado entre CriarContratoUseCase e PreVisualizarContratoUseCase -- os dois
 * precisam do mesmo valor (criar grava, pré-visualizar só mostra o que vai ser gravado,
 * nunca pode divergir).
 */
@Injectable()
export class ObterValorPlanoAtivoService {
  constructor(
    @Inject(ASSINATURAS_REPOSITORIO) private readonly assinaturas: AssinaturasRepositorioPort,
    @Inject(PLANOS_REPOSITORIO) private readonly planos: PlanosRepositorioPort,
    @Inject(PLANOS_REVENDA_CREDITOS_REPOSITORIO) private readonly planosRevenda: PlanosRevendaCreditosRepositorioPort,
  ) {}

  /** Revenda do contador (preço que ele cobra do cliente) tem prioridade sobre o preço base da plataforma -- mesma regra de ModalCadastrarEmpresa. 0 se não tiver assinatura ativa (nada a somar). */
  async executar(empresaVinculadaId: string): Promise<number> {
    const assinatura = await this.assinaturas.buscarAtivaPorEmpresa(empresaVinculadaId);
    if (!assinatura) return 0;
    const revenda = await this.planosRevenda.obterAtivoPorContadorEPlano(assinatura.contadorId, assinatura.planoId);
    if (revenda) return revenda.valorVenda;
    const plano = await this.planos.buscarPorId(assinatura.planoId);
    return plano?.preco ?? 0;
  }
}
