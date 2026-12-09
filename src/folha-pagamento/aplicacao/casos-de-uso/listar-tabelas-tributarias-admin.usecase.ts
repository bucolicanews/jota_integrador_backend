import { Inject, Injectable } from '@nestjs/common';
import { TABELAS_TRIBUTARIAS_ADMIN_REPOSITORIO, TabelaTributariaAdmin, TabelasTributariasAdminRepositorioPort } from '../portas/tabelas-tributarias-admin-repositorio.port';
import { TipoTabelaTributaria } from '../portas/tabelas-tributarias-repositorio.port';

@Injectable()
export class ListarTabelasTributariasAdminUseCase {
  constructor(@Inject(TABELAS_TRIBUTARIAS_ADMIN_REPOSITORIO) private readonly repositorio: TabelasTributariasAdminRepositorioPort) {}

  async executar(empresaId: string | null, tipo?: TipoTabelaTributaria): Promise<TabelaTributariaAdmin[]> {
    return this.repositorio.listarTodas(empresaId, tipo);
  }
}
