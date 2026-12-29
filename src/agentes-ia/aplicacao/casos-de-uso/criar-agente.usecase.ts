import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { Agente } from '../../dominio/agente';
import { validarDadosAgente } from '../../dominio/agente';
import { AGENTES_REPOSITORIO, AgentesRepositorioPort, DadosNovoAgente } from '../portas/agentes-repositorio.port';

@Injectable()
export class CriarAgenteUseCase {
  constructor(@Inject(AGENTES_REPOSITORIO) private readonly agentes: AgentesRepositorioPort) {}

  async executar(dados: DadosNovoAgente): Promise<Agente> {
    try {
      validarDadosAgente(dados.nome, dados.slug, dados.descricao, dados.systemPromptBase);
    } catch (erro) {
      throw new BadRequestException((erro as Error).message);
    }
    return this.agentes.criar(dados);
  }
}
