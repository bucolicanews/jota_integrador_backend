import { Body, Controller, ForbiddenException, Get, Inject, NotFoundException, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { ExigirPermissao } from '../../auth/apresentacao/decorators/exigir-permissao.decorator';
import { UsuarioAtual } from '../../auth/apresentacao/decorators/usuario-atual.decorator';
import { PapeisGuard } from '../../auth/apresentacao/guards/papeis.guard';
import { PermissoesGuard } from '../../auth/apresentacao/guards/permissoes.guard';
import { SupabaseAuthGuard } from '../../auth/apresentacao/guards/supabase-auth.guard';
import { UsuarioAutenticado } from '../../auth/apresentacao/tipos/requisicao-autenticada';
import { Empresa, EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../empresas/aplicacao/portas/empresas-repositorio.port';
import { temPosseDaEmpresa } from '../../empresas/dominio/empresa';
import { ExecutarAgenteUseCase } from '../aplicacao/casos-de-uso/executar-agente.usecase';
import { ListarExecucoesUseCase } from '../aplicacao/casos-de-uso/listar-execucoes.usecase';
import { AgenteExecucao } from '../dominio/agente-execucao';
import { ExecutarAgenteDto } from './dto/executar-agente.dto';

/** Posse/módulo igual ao resto do sistema (mesmo gate de AgenteComprovantesRevisaoController) -- contadorId NUNCA vem daqui, é resolvido dentro de ExecutarAgenteUseCase a partir da própria empresa. */
@Controller('empresas/:empresaId/agentes/:agenteId')
@UseGuards(SupabaseAuthGuard, PapeisGuard, PermissoesGuard)
export class AgentesExecucaoController {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    private readonly executarAgente: ExecutarAgenteUseCase,
    private readonly listarExecucoes: ListarExecucoesUseCase,
  ) {}

  @Post('execucoes')
  @ExigirPermissao('agentes_ia:editar')
  async executar(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('agenteId', ParseUUIDPipe) agenteId: string,
    @Body() dto: ExecutarAgenteDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<AgenteExecucao> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);

    return this.executarAgente.executar({
      agenteId,
      empresaId,
      usuarioSolicitanteId: usuarioAtual.id,
      recursoAnalisado: dto.recursoAnalisado,
      referenciaRecursoId: dto.referenciaRecursoId ?? null,
      pergunta: dto.pergunta,
    });
  }

  @Get('execucoes')
  @ExigirPermissao('agentes_ia:visualizar')
  async listar(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('agenteId', ParseUUIDPipe) agenteId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<AgenteExecucao[]> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.listarExecucoes.executar(empresaId, agenteId);
  }

  private async buscarEmpresaOuFalhar(empresaId: string): Promise<Empresa> {
    const empresa = await this.empresasRepositorio.buscarPorId(empresaId);
    if (!empresa) throw new NotFoundException('Empresa não encontrada');
    return empresa;
  }

  private exigirPosse(usuarioAtual: UsuarioAutenticado, empresa: Empresa): void {
    if (!temPosseDaEmpresa(usuarioAtual, empresa)) {
      throw new ForbiddenException('Sem autoridade sobre esta empresa');
    }
  }
}
