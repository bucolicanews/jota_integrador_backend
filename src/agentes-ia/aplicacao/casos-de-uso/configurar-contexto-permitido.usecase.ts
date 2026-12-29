import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { AgenteContextoPermitido, validarContextoPermitido } from '../../dominio/agente-contexto-permitido';
import { AGENTES_REPOSITORIO, AgentesRepositorioPort } from '../portas/agentes-repositorio.port';
import {
  AGENTE_CONTEXTO_PERMITIDO_REPOSITORIO,
  AgenteContextoPermitidoRepositorioPort,
} from '../portas/agente-contexto-permitido-repositorio.port';

/** Núcleo da regra "agente nunca vê dado sigiloso/de outro tenant" -- validarContextoPermitido roda aqui ANTES do insert, e de novo no trigger do banco (20261228000001). Duas camadas, nenhuma dependendo só da outra. */
@Injectable()
export class ConfigurarContextoPermitidoUseCase {
  constructor(
    @Inject(AGENTES_REPOSITORIO) private readonly agentes: AgentesRepositorioPort,
    @Inject(AGENTE_CONTEXTO_PERMITIDO_REPOSITORIO) private readonly contextoPermitido: AgenteContextoPermitidoRepositorioPort,
  ) {}

  async executar(agenteId: string, tabelaPermitida: string, colunasPermitidas: string[], criadoPor: string): Promise<AgenteContextoPermitido> {
    const agente = await this.agentes.buscarPorId(agenteId);
    if (!agente) throw new NotFoundException('Agente não encontrado');

    try {
      validarContextoPermitido(tabelaPermitida, colunasPermitidas);
    } catch (erro) {
      throw new BadRequestException((erro as Error).message);
    }

    return this.contextoPermitido.cadastrar(agenteId, tabelaPermitida, colunasPermitidas, criadoPor);
  }
}
