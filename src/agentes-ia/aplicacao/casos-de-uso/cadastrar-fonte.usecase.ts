import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { validarDadosFonte } from '../../dominio/agente-fonte';
import { AgenteFonte } from '../../dominio/agente-fonte';
import { AGENTES_REPOSITORIO, AgentesRepositorioPort } from '../portas/agentes-repositorio.port';
import { AGENTE_FONTES_REPOSITORIO, AgenteFontesRepositorioPort, DadosNovaFonte } from '../portas/agente-fontes-repositorio.port';

@Injectable()
export class CadastrarFonteUseCase {
  constructor(
    @Inject(AGENTES_REPOSITORIO) private readonly agentes: AgentesRepositorioPort,
    @Inject(AGENTE_FONTES_REPOSITORIO) private readonly fontes: AgenteFontesRepositorioPort,
  ) {}

  async executar(dados: DadosNovaFonte): Promise<AgenteFonte> {
    const agente = await this.agentes.buscarPorId(dados.agenteId);
    if (!agente) throw new NotFoundException('Agente não encontrado');

    try {
      validarDadosFonte(dados.tipo, dados.url, dados.conteudoRef);
    } catch (erro) {
      throw new BadRequestException((erro as Error).message);
    }

    // Nasce pendente_revisao sempre (repositório fixa isso, ver infraestrutura) -- cadastrar
    // não é o mesmo que aprovar, mesmo quando quem cadastra é o próprio SUPER_ADMIN.
    return this.fontes.criar(dados);
  }
}
