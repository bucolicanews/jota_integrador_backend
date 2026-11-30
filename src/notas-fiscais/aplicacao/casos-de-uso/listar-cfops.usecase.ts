import { Inject, Injectable } from '@nestjs/common';
import { Cfop } from '../../dominio/cfop';
import { CFOPS_REPOSITORIO, CfopsRepositorioPort } from '../portas/cfops-repositorio.port';

@Injectable()
export class ListarCfopsUseCase {
  constructor(@Inject(CFOPS_REPOSITORIO) private readonly repositorio: CfopsRepositorioPort) {}

  async executar(): Promise<Cfop[]> {
    return this.repositorio.listarCatalogo();
  }
}
