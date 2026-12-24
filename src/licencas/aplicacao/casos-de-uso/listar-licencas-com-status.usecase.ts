import { Inject, Injectable } from '@nestjs/common';
import { LICENCAS_REPOSITORIO, Licenca, LicencasRepositorioPort } from '../portas/licencas-repositorio.port';

export type StatusLicenca = 'ativa' | 'atrasada' | 'emAndamento' | 'concluida';

export interface LicencaComStatus extends Licenca {
  status: StatusLicenca;
}

/**
 * Status ATUAL de cada licença (1 por licença, não agregado por ano como o dashboard) --
 * olha o ciclo mais recente (maior vencimento_referente) dela: sem ciclo nenhum ainda =
 * ativa (regra nova, nunca disparou); ciclo mais recente numa coluna eh_final = concluída
 * (última obrigação cumprida, mesmo que a recorrência vá gerar outro ciclo no futuro);
 * ciclo mais recente ainda aberto = atrasada (vencimento já passou) ou em andamento.
 */
@Injectable()
export class ListarLicencasComStatusUseCase {
  constructor(@Inject(LICENCAS_REPOSITORIO) private readonly repositorio: LicencasRepositorioPort) {}

  async executar(empresaId: string): Promise<LicencaComStatus[]> {
    const [licencas, ciclos] = await Promise.all([
      this.repositorio.listarPorEmpresa(empresaId),
      this.repositorio.listarCiclosPorEmpresa(empresaId),
    ]);
    const hoje = new Date().toISOString().slice(0, 10);

    return licencas.map((licenca) => {
      const ciclosDaLicenca = ciclos
        .filter((c) => c.licencaId === licenca.id)
        .sort((a, b) => (a.vencimentoReferente < b.vencimentoReferente ? 1 : -1));
      const ultimoCiclo = ciclosDaLicenca[0];

      let status: StatusLicenca;
      if (!ultimoCiclo) status = 'ativa';
      else if (ultimoCiclo.ehFinal) status = 'concluida';
      else if (ultimoCiclo.vencimentoReferente < hoje) status = 'atrasada';
      else status = 'emAndamento';

      return { ...licenca, status };
    });
  }
}
