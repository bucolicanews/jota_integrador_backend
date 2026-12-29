import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Agente, validarDadosAgente } from '../../dominio/agente';
import { AGENTES_REPOSITORIO, AgentesRepositorioPort, DadosAtualizacaoAgente } from '../portas/agentes-repositorio.port';

@Injectable()
export class AtualizarAgenteUseCase {
  constructor(@Inject(AGENTES_REPOSITORIO) private readonly agentes: AgentesRepositorioPort) {}

  async executar(id: string, dados: DadosAtualizacaoAgente): Promise<Agente> {
    const atual = await this.agentes.buscarPorId(id);
    if (!atual) throw new NotFoundException('Agente não encontrado');

    try {
      validarDadosAgente(
        dados.nome ?? atual.nome,
        atual.slug, // slug é imutável depois de criado -- não faz parte de DadosAtualizacaoAgente de propósito
        dados.descricao ?? atual.descricao,
        dados.systemPromptBase ?? atual.systemPromptBase,
      );
    } catch (erro) {
      throw new BadRequestException((erro as Error).message);
    }

    return this.agentes.atualizar(id, dados);
  }
}
