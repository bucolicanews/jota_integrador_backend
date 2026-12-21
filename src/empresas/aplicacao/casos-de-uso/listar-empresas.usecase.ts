import { Inject, Injectable } from '@nestjs/common';
import {
  EMPRESAS_REPOSITORIO,
  Empresa,
  EmpresasRepositorioPort,
} from '../portas/empresas-repositorio.port';

@Injectable()
export class ListarEmpresasUseCase {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
  ) {}

  /** contadorId null só é válido pro SUPER_ADMIN (controller garante isso) -- lista todas as empresas do sistema, sem filtro. */
  async executar(contadorId: string | null): Promise<Empresa[]> {
    return contadorId ? this.empresasRepositorio.listarPorContador(contadorId) : this.empresasRepositorio.listarTodas();
  }
}
