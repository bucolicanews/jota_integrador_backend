import { Inject, Injectable } from '@nestjs/common';
import { ConfiguracaoLancamentoCfop } from '../../dominio/cfop';
import { CFOPS_REPOSITORIO, CfopsRepositorioPort } from '../portas/cfops-repositorio.port';

@Injectable()
export class ListarConfiguracoesLancamentoCfopUseCase {
  constructor(@Inject(CFOPS_REPOSITORIO) private readonly repositorio: CfopsRepositorioPort) {}

  async executar(empresaId: string): Promise<ConfiguracaoLancamentoCfop[]> {
    return this.repositorio.listarConfiguracoesPorEmpresa(empresaId);
  }
}
