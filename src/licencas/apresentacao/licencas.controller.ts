import { Body, Controller, Delete, ForbiddenException, Get, Inject, NotFoundException, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { ExigirPermissao } from '../../auth/apresentacao/decorators/exigir-permissao.decorator';
import { UsuarioAtual } from '../../auth/apresentacao/decorators/usuario-atual.decorator';
import { PapeisGuard } from '../../auth/apresentacao/guards/papeis.guard';
import { PermissoesGuard } from '../../auth/apresentacao/guards/permissoes.guard';
import { SupabaseAuthGuard } from '../../auth/apresentacao/guards/supabase-auth.guard';
import { UsuarioAutenticado } from '../../auth/apresentacao/tipos/requisicao-autenticada';
import { Papel } from '../../auth/dominio/papel';
import { ExigirModulo } from '../../common/modulos/exigir-modulo.decorator';
import { ModulosGuard } from '../../common/modulos/modulos.guard';
import { Empresa, EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../empresas/aplicacao/portas/empresas-repositorio.port';
import { QUADROS_TAREFAS_REPOSITORIO, QuadrosTarefasRepositorioPort } from '../../tarefas/aplicacao/portas/quadros-tarefas-repositorio.port';
import { AtualizarLicencaUseCase } from '../aplicacao/casos-de-uso/atualizar-licenca.usecase';
import { CriarLicencaUseCase } from '../aplicacao/casos-de-uso/criar-licenca.usecase';
import { ExcluirLicencaUseCase } from '../aplicacao/casos-de-uso/excluir-licenca.usecase';
import { ListarGeracoesLicencaUseCase } from '../aplicacao/casos-de-uso/listar-geracoes-licenca.usecase';
import { LicencaComStatus, ListarLicencasComStatusUseCase } from '../aplicacao/casos-de-uso/listar-licencas-com-status.usecase';
import { ListarLicencasUseCase } from '../aplicacao/casos-de-uso/listar-licencas.usecase';
import { LinhaDashboardLicencas, ObterDashboardLicencasUseCase } from '../aplicacao/casos-de-uso/obter-dashboard-licencas.usecase';
import { GeracaoLicenca, Licenca } from '../aplicacao/portas/licencas-repositorio.port';
import { AtualizarLicencaDto } from './dto/atualizar-licenca.dto';
import { CriarLicencaDto } from './dto/criar-licenca.dto';

/**
 * Mesma autoridade isolada do módulo Tarefas (não replicar o padrão "contador age pela
 * carteira inteira" de protocolos/contratos): cada vínculo (empresa-cliente, escritório
 * do contador, Jota) cria e enxerga só as PRÓPRIAS licenças. O alerta pro contador das
 * empresas-cliente da carteira é responsabilidade só do cron (ver licencas-recorrencia.cron.ts),
 * nunca deste controller.
 */
@Controller('empresas/:empresaId/licencas')
@UseGuards(SupabaseAuthGuard, PapeisGuard, PermissoesGuard, ModulosGuard)
@ExigirModulo('licencas')
export class LicencasController {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(QUADROS_TAREFAS_REPOSITORIO) private readonly quadrosRepositorio: QuadrosTarefasRepositorioPort,
    private readonly criarLicenca: CriarLicencaUseCase,
    private readonly listarLicencas: ListarLicencasUseCase,
    private readonly atualizarLicenca: AtualizarLicencaUseCase,
    private readonly excluirLicenca: ExcluirLicencaUseCase,
    private readonly listarGeracoesLicenca: ListarGeracoesLicencaUseCase,
    private readonly obterDashboardLicencas: ObterDashboardLicencasUseCase,
    private readonly listarLicencasComStatus: ListarLicencasComStatusUseCase,
  ) {}

  @Get('dashboard')
  @ExigirPermissao('licencas:visualizar')
  async dashboard(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<LinhaDashboardLicencas[]> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosseIsolada(usuarioAtual, empresa);
    return this.obterDashboardLicencas.executar(empresaId);
  }

  @Get('com-status')
  @ExigirPermissao('licencas:visualizar')
  async comStatus(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<LicencaComStatus[]> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosseIsolada(usuarioAtual, empresa);
    return this.listarLicencasComStatus.executar(empresaId);
  }

  @Get()
  @ExigirPermissao('licencas:visualizar')
  async listar(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<Licenca[]> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosseIsolada(usuarioAtual, empresa);
    return this.listarLicencas.executar(empresaId);
  }

  @Post()
  @ExigirPermissao('licencas:criar')
  async criar(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Body() dto: CriarLicencaDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<Licenca> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosseIsolada(usuarioAtual, empresa);
    await this.exigirColunaDoQuadroNaEmpresa(dto.quadroId, dto.colunaInicialId, empresaId);

    if (dto.frequencia === 'personalizada' && !dto.intervaloDias) {
      throw new NotFoundException('intervaloDias é obrigatório quando frequencia=personalizada');
    }

    return this.criarLicenca.executar({
      empresaId,
      nome: dto.nome,
      descricao: dto.descricao ?? null,
      frequencia: dto.frequencia,
      intervaloDias: dto.intervaloDias ?? null,
      proximoVencimento: dto.proximoVencimento,
      diasAntecedenciaAlerta: dto.diasAntecedenciaAlerta ?? 30,
      quadroId: dto.quadroId,
      colunaInicialId: dto.colunaInicialId,
      criadoPor: usuarioAtual.id,
    });
  }

  @Patch(':id')
  @ExigirPermissao('licencas:editar')
  async atualizar(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AtualizarLicencaDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ ok: true }> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosseIsolada(usuarioAtual, empresa);
    if (dto.quadroId && dto.colunaInicialId) {
      await this.exigirColunaDoQuadroNaEmpresa(dto.quadroId, dto.colunaInicialId, empresaId);
    }
    await this.atualizarLicenca.executar(id, empresaId, dto);
    return { ok: true };
  }

  @Delete(':id')
  @ExigirPermissao('licencas:excluir')
  async excluir(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ ok: true }> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosseIsolada(usuarioAtual, empresa);
    await this.excluirLicenca.executar(id, empresaId);
    return { ok: true };
  }

  @Get(':id/geracoes')
  @ExigirPermissao('licencas:visualizar')
  async geracoes(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<GeracaoLicenca[]> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosseIsolada(usuarioAtual, empresa);
    return this.listarGeracoesLicenca.executar(id, empresaId);
  }

  private async buscarEmpresaOuFalhar(empresaId: string): Promise<Empresa> {
    const empresa = await this.empresasRepositorio.buscarPorId(empresaId);
    if (!empresa) throw new NotFoundException('Empresa não encontrada');
    return empresa;
  }

  /** `quadroId`/`colunaInicialId` nunca aceitos crus -- sempre revalida que a coluna pertence ao quadro e o quadro pertence à empresa da rota. */
  private async exigirColunaDoQuadroNaEmpresa(quadroId: string, colunaId: string, empresaId: string): Promise<void> {
    const quadro = await this.quadrosRepositorio.obterPorId(quadroId);
    if (!quadro || quadro.empresaId !== empresaId) {
      throw new NotFoundException('Quadro não encontrado nesta empresa');
    }
    if (!quadro.colunas.some((coluna) => coluna.id === colunaId)) {
      throw new NotFoundException('Coluna não encontrada neste quadro');
    }
  }

  /** Mesma autoridade isolada de TarefasController.exigirPosseIsolada -- ver comentário da classe. */
  private exigirPosseIsolada(usuarioAtual: UsuarioAutenticado, empresa: Empresa): void {
    if (usuarioAtual.papel === Papel.SUPER_ADMIN) return;
    if (usuarioAtual.contadorId !== null && usuarioAtual.contadorId === empresa.contadorId && empresa.tipo === 'interna_contador') return;
    if (usuarioAtual.empresaId !== null && usuarioAtual.empresaId === empresa.id) return;
    if (usuarioAtual.escopo === 'plataforma' && empresa.tipo === 'interna_plataforma') return;
    throw new ForbiddenException('Sem autoridade sobre as licenças desta empresa');
  }
}
