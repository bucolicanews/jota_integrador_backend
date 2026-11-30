import { Inject, Injectable } from '@nestjs/common';
import { ESOCIAL_REPOSITORIO, EsocialRepositorioPort, FiltroImportacoesEsocial, ImportacaoEsocial } from '../portas/esocial-repositorio.port';

@Injectable()
export class ListarImportacoesEsocialUseCase {
  constructor(@Inject(ESOCIAL_REPOSITORIO) private readonly repositorio: EsocialRepositorioPort) {}

  async executar(empresaId: string, filtro: FiltroImportacoesEsocial): Promise<ImportacaoEsocial[]> {
    return this.repositorio.listarImportacoes(empresaId, filtro);
  }
}
