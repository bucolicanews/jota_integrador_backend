import { Inject, Injectable } from '@nestjs/common';
import { TABELAS_TRIBUTARIAS_ADMIN_REPOSITORIO, TabelasTributariasAdminRepositorioPort } from '../portas/tabelas-tributarias-admin-repositorio.port';

@Injectable()
export class EncerrarVigenciaTabelaTributariaAdminUseCase {
  constructor(@Inject(TABELAS_TRIBUTARIAS_ADMIN_REPOSITORIO) private readonly repositorio: TabelasTributariasAdminRepositorioPort) {}

  async executar(id: string, vigenciaFim: string): Promise<void> {
    return this.repositorio.encerrarVigencia(id, vigenciaFim);
  }
}
