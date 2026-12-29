import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { AgenteFonte } from '../../dominio/agente-fonte';
import { AGENTE_FONTES_REPOSITORIO, AgenteFontesRepositorioPort } from '../portas/agente-fontes-repositorio.port';

/** Único jeito de uma fonte sair de pendente_revisao pra ativa -- sempre um humano (SUPER_ADMIN), nunca automático, mesmo pra mudança detectada numa fonte que já era ativa antes (docs/SEGURANCA.md, agente_fontes). */
@Injectable()
export class AprovarFonteUseCase {
  constructor(@Inject(AGENTE_FONTES_REPOSITORIO) private readonly fontes: AgenteFontesRepositorioPort) {}

  async executar(id: string, aprovadoPor: string): Promise<AgenteFonte> {
    const fonte = await this.fontes.buscarPorId(id);
    if (!fonte) throw new NotFoundException('Fonte não encontrada');
    return this.fontes.aprovar(id, aprovadoPor);
  }
}
