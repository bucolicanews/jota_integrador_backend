import { Inject, Injectable } from '@nestjs/common';
import { MAPEAMENTOS_CATEGORIA_CONTA_REPOSITORIO, MapeamentoCategoriaConta, MapeamentosCategoriaContaRepositorioPort } from '../portas/mapeamentos-categoria-conta-repositorio.port';

@Injectable()
export class ListarMapeamentosCategoriaUseCase {
  constructor(@Inject(MAPEAMENTOS_CATEGORIA_CONTA_REPOSITORIO) private readonly repositorio: MapeamentosCategoriaContaRepositorioPort) {}

  executar(empresaId: string): Promise<MapeamentoCategoriaConta[]> {
    return this.repositorio.listarPorEmpresa(empresaId);
  }
}
