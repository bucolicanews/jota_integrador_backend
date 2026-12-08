import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { SincronizarDistribuicaoDfeTodasEmpresasUseCase } from '../aplicacao/casos-de-uso/sincronizar-distribuicao-dfe-todas-empresas.usecase';

/** Cadência de 1h casa com a janela de espera mandatória da SEFAZ (cStat 137/138-esgotado/656) -- ver SincronizarDistribuicaoDfeEmpresaUseCase. Log de contagem já fica no próprio use case. */
@Injectable()
export class DistribuicaoDfeSincronizacaoCron {
  constructor(private readonly sincronizarTodasEmpresas: SincronizarDistribuicaoDfeTodasEmpresasUseCase) {}

  @Cron(CronExpression.EVERY_HOUR)
  async executar(): Promise<void> {
    await this.sincronizarTodasEmpresas.executar();
  }
}
