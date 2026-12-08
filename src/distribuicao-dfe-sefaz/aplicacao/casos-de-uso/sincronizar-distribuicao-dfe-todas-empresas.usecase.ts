import { Inject, Injectable, Logger } from '@nestjs/common';
import { CERTIFICADOS_REPOSITORIO, CertificadosRepositorioPort } from '../../../certificados/aplicacao/portas/certificados-repositorio.port';
import { SincronizarDistribuicaoDfeEmpresaUseCase } from './sincronizar-distribuicao-dfe-empresa.usecase';

/** Mesmo padrão de SincronizarDasTodasEmpresasUseCase (das-sincronizacao.cron.ts) -- candidate list, try/catch por empresa (1 falha nunca aborta as demais), log de contagem. */
@Injectable()
export class SincronizarDistribuicaoDfeTodasEmpresasUseCase {
  private readonly logger = new Logger(SincronizarDistribuicaoDfeTodasEmpresasUseCase.name);

  constructor(
    @Inject(CERTIFICADOS_REPOSITORIO) private readonly certificadosRepositorio: CertificadosRepositorioPort,
    private readonly sincronizarEmpresa: SincronizarDistribuicaoDfeEmpresaUseCase,
  ) {}

  async executar(): Promise<void> {
    const empresaIds = await this.certificadosRepositorio.listarEmpresasComCertificadoA1Ativo();
    let sucesso = 0;
    let falha = 0;

    for (const empresaId of empresaIds) {
      try {
        await this.sincronizarEmpresa.executar(empresaId);
        sucesso++;
      } catch (erro) {
        falha++;
        this.logger.error(`Falha ao sincronizar distribuição DFe da empresa ${empresaId}: ${(erro as Error).message}`);
      }
    }

    this.logger.log(`Sincronização de distribuição DFe concluída: ${sucesso} ok, ${falha} falha(s), ${empresaIds.length} candidata(s)`);
  }
}
