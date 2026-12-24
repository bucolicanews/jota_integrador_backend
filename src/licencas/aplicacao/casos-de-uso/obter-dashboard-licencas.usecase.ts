import { Inject, Injectable } from '@nestjs/common';
import { LICENCAS_REPOSITORIO, LicencasRepositorioPort } from '../portas/licencas-repositorio.port';

export interface LinhaDashboardLicencas {
  ano: number;
  ativas: number;
  atrasadas: number;
  emAndamento: number;
  concluidas: number;
}

/**
 * Ano+status é por CICLO (licencas_geracoes), não pela licença em si -- `proximo_vencimento`
 * já avança pro próximo ciclo assim que a tarefa é criada (ver LicencasRecorrenciaCron),
 * então não serve pra saber se o ciclo ATUAL terminou. "Ativa" é a exceção: representa a
 * licença com a recorrência ligada (ativo=true) cujo próximo vencimento ainda não gerou
 * ciclo nenhum (fora da janela de antecedência) -- só conta no ano do próprio
 * proximoVencimento, e só se aquele ano ainda não tiver ciclo pra essa licença (senão
 * dobraria contagem com Atrasada/Em Andamento/Concluída do mesmo ano).
 */
@Injectable()
export class ObterDashboardLicencasUseCase {
  constructor(@Inject(LICENCAS_REPOSITORIO) private readonly repositorio: LicencasRepositorioPort) {}

  async executar(empresaId: string): Promise<LinhaDashboardLicencas[]> {
    const [licencasAtivas, ciclos] = await Promise.all([
      this.repositorio.listarPorEmpresa(empresaId),
      this.repositorio.listarCiclosPorEmpresa(empresaId),
    ]);
    const hoje = new Date().toISOString().slice(0, 10);

    const porAno = new Map<number, LinhaDashboardLicencas>();
    const bucket = (ano: number): LinhaDashboardLicencas => {
      if (!porAno.has(ano)) porAno.set(ano, { ano, ativas: 0, atrasadas: 0, emAndamento: 0, concluidas: 0 });
      return porAno.get(ano)!;
    };

    const anosComCicloPorLicenca = new Map<string, Set<number>>();
    for (const ciclo of ciclos) {
      const ano = Number(ciclo.vencimentoReferente.slice(0, 4));
      const linha = bucket(ano);
      if (ciclo.ehFinal) linha.concluidas++;
      else if (ciclo.vencimentoReferente < hoje) linha.atrasadas++;
      else linha.emAndamento++;

      if (!anosComCicloPorLicenca.has(ciclo.licencaId)) anosComCicloPorLicenca.set(ciclo.licencaId, new Set());
      anosComCicloPorLicenca.get(ciclo.licencaId)!.add(ano);
    }

    for (const licenca of licencasAtivas) {
      const anoProximo = Number(licenca.proximoVencimento.slice(0, 4));
      const anosDaLicenca = anosComCicloPorLicenca.get(licenca.id);
      if (!anosDaLicenca?.has(anoProximo)) {
        bucket(anoProximo).ativas++;
      }
    }

    return Array.from(porAno.values()).sort((a, b) => a.ano - b.ano);
  }
}
