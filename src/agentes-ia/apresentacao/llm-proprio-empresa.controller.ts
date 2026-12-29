import { Body, Controller, Delete, ForbiddenException, Get, Inject, NotFoundException, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { ExigirPermissao } from '../../auth/apresentacao/decorators/exigir-permissao.decorator';
import { UsuarioAtual } from '../../auth/apresentacao/decorators/usuario-atual.decorator';
import { PapeisGuard } from '../../auth/apresentacao/guards/papeis.guard';
import { PermissoesGuard } from '../../auth/apresentacao/guards/permissoes.guard';
import { SupabaseAuthGuard } from '../../auth/apresentacao/guards/supabase-auth.guard';
import { UsuarioAutenticado } from '../../auth/apresentacao/tipos/requisicao-autenticada';
import { Empresa, EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../empresas/aplicacao/portas/empresas-repositorio.port';
import { temPosseDaEmpresa } from '../../empresas/dominio/empresa';
import { AtualizarLlmEmpresaUseCase } from '../aplicacao/casos-de-uso/atualizar-llm-empresa.usecase';
import { CriarLlmEmpresaUseCase } from '../aplicacao/casos-de-uso/criar-llm-empresa.usecase';
import { ListarLlmEmpresaUseCase } from '../aplicacao/casos-de-uso/listar-llm-empresa.usecase';
import { RemoverLlmEmpresaUseCase } from '../aplicacao/casos-de-uso/remover-llm-empresa.usecase';
import { ListarModelosLlmService } from '../../common/llm/listar-modelos-llm.service';
import { AtualizarLlmEmpresaDto } from './dto/atualizar-llm-empresa.dto';
import { CriarLlmEmpresaDto } from './dto/criar-llm-empresa.dto';
import { TestarChaveLlmDto } from './dto/testar-chave-llm.dto';

/** BYOK por empresa: mesmo gate de posse de agente-comprovantes/agentes-execucao -- contador dono ou empresário dono configuram a própria chave, nunca crédito de outra empresa é afetado. Ter 1+ entrada ativa aqui já basta pra essa empresa nunca pagar crédito da plataforma (AgenteCadeiaLlmService tenta isso primeiro, sempre). */
@Controller('empresas/:empresaId/agentes-ia/llm-proprio')
@UseGuards(SupabaseAuthGuard, PapeisGuard, PermissoesGuard)
export class LlmProprioEmpresaController {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    private readonly criarLlmEmpresa: CriarLlmEmpresaUseCase,
    private readonly listarLlmEmpresa: ListarLlmEmpresaUseCase,
    private readonly atualizarLlmEmpresa: AtualizarLlmEmpresaUseCase,
    private readonly removerLlmEmpresa: RemoverLlmEmpresaUseCase,
    private readonly listarModelosLlm: ListarModelosLlmService,
  ) {}

  /** Conecta no provedor com a chave informada e devolve os modelos reais disponíveis -- valida a chave antes de cadastrar. */
  @Post('testar-chave')
  @ExigirPermissao('agentes_ia:editar')
  async testarChave(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Body() dto: TestarChaveLlmDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ modelos: string[] }> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    const modelos = await this.listarModelosLlm.executar(dto.provedorLlm, dto.chaveApi);
    return { modelos };
  }

  @Get()
  @ExigirPermissao('agentes_ia:visualizar')
  async listar(@Param('empresaId', ParseUUIDPipe) empresaId: string, @UsuarioAtual() usuarioAtual: UsuarioAutenticado) {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.listarLlmEmpresa.executar(empresaId);
  }

  @Post()
  @ExigirPermissao('agentes_ia:editar')
  async criar(@Param('empresaId', ParseUUIDPipe) empresaId: string, @Body() dto: CriarLlmEmpresaDto, @UsuarioAtual() usuarioAtual: UsuarioAutenticado) {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.criarLlmEmpresa.executar({ ...dto, modelo: dto.modelo ?? null, empresaId, atualizadoPor: usuarioAtual.id });
  }

  @Patch(':id')
  @ExigirPermissao('agentes_ia:editar')
  async atualizar(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AtualizarLlmEmpresaDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ) {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.atualizarLlmEmpresa.executar(id, empresaId, { ...dto, atualizadoPor: usuarioAtual.id });
  }

  @Delete(':id')
  @ExigirPermissao('agentes_ia:editar')
  async remover(@Param('empresaId', ParseUUIDPipe) empresaId: string, @Param('id', ParseUUIDPipe) id: string, @UsuarioAtual() usuarioAtual: UsuarioAutenticado): Promise<{ ok: true }> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    await this.removerLlmEmpresa.executar(id, empresaId);
    return { ok: true };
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
