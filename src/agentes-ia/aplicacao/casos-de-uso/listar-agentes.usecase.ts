import { Inject, Injectable } from '@nestjs/common';
import { Agente } from '../../dominio/agente';
import { AGENTES_REPOSITORIO, AgentesRepositorioPort } from '../portas/agentes-repositorio.port';

@Injectable()
export class ListarAgentesUseCase {
  constructor(@Inject(AGENTES_REPOSITORIO) private readonly agentes: AgentesRepositorioPort) {}

  async executar(somenteAtivos: boolean): Promise<Agente[]> {
    return this.agentes.listar(somenteAtivos);
  }
}
