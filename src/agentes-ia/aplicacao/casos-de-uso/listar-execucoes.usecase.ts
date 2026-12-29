import { Inject, Injectable } from '@nestjs/common';
import { AgenteExecucao } from '../../dominio/agente-execucao';
import { AGENTE_EXECUCOES_REPOSITORIO, AgenteExecucoesRepositorioPort } from '../portas/agente-execucoes-repositorio.port';

@Injectable()
export class ListarExecucoesUseCase {
  constructor(@Inject(AGENTE_EXECUCOES_REPOSITORIO) private readonly execucoes: AgenteExecucoesRepositorioPort) {}

  async executar(empresaId: string, agenteId?: string): Promise<AgenteExecucao[]> {
    return this.execucoes.listarPorEmpresa(empresaId, agenteId);
  }
}
