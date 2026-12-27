import { BadRequestException, Body, Controller, ForbiddenException, Get, Inject, NotFoundException, Param, ParseUUIDPipe, Post, Patch, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { ExigirPermissao } from '../../auth/apresentacao/decorators/exigir-permissao.decorator';
import { UsuarioAtual } from '../../auth/apresentacao/decorators/usuario-atual.decorator';
import { PapeisGuard } from '../../auth/apresentacao/guards/papeis.guard';
import { PermissoesGuard } from '../../auth/apresentacao/guards/permissoes.guard';
import { SupabaseAuthGuard } from '../../auth/apresentacao/guards/supabase-auth.guard';
import { UsuarioAutenticado } from '../../auth/apresentacao/tipos/requisicao-autenticada';
import { ExigirModulo } from '../../common/modulos/exigir-modulo.decorator';
import { ModulosGuard } from '../../common/modulos/modulos.guard';
import { Empresa, EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../empresas/aplicacao/portas/empresas-repositorio.port';
import { temPosseDaEmpresa } from '../../empresas/dominio/empresa';
import { ComprovanteRecebido } from '../dominio/comprovante-recebido';
import { ConfirmarLancamentoPropostoUseCase } from '../aplicacao/casos-de-uso/confirmar-lancamento-proposto.usecase';
import { ListarComprovantesUseCase } from '../aplicacao/casos-de-uso/listar-comprovantes.usecase';
import { ProcessarComprovanteUseCase } from '../aplicacao/casos-de-uso/processar-comprovante.usecase';
import { ReclassificarComprovanteUseCase } from '../aplicacao/casos-de-uso/reclassificar-comprovante.usecase';
import { RejeitarLancamentoPropostoUseCase } from '../aplicacao/casos-de-uso/rejeitar-lancamento-proposto.usecase';
import { ReclassificarComprovanteDto } from './dto/reclassificar-comprovante.dto';

const TAMANHO_MAXIMO_ARQUIVO = 10 * 1024 * 1024; // 10MB -- comprovante é foto/PDF, generoso o suficiente

/** Fila de revisão -- mesmo gate de posse/módulo do controller de configuração (empresa/contador/admin self-service). */
@Controller('empresas/:empresaId/agente-comprovantes/comprovantes')
@UseGuards(SupabaseAuthGuard, PapeisGuard, PermissoesGuard, ModulosGuard)
@ExigirModulo('agente_comprovantes')
export class AgenteComprovantesRevisaoController {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    private readonly processarComprovante: ProcessarComprovanteUseCase,
    private readonly listarComprovantes: ListarComprovantesUseCase,
    private readonly confirmarLancamento: ConfirmarLancamentoPropostoUseCase,
    private readonly rejeitarLancamento: RejeitarLancamentoPropostoUseCase,
    private readonly reclassificarComprovante: ReclassificarComprovanteUseCase,
  ) {}

  @Get()
  @ExigirPermissao('agente_comprovantes:visualizar')
  async listar(@Param('empresaId', ParseUUIDPipe) empresaId: string, @UsuarioAtual() usuarioAtual: UsuarioAutenticado): Promise<ComprovanteRecebido[]> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.listarComprovantes.executar(empresaId);
  }

  @Post()
  @ExigirPermissao('agente_comprovantes:editar')
  @UseInterceptors(FileInterceptor('arquivo', { storage: memoryStorage(), limits: { fileSize: TAMANHO_MAXIMO_ARQUIVO } }))
  async enviar(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @UploadedFile() arquivo: Express.Multer.File | undefined,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<ComprovanteRecebido> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);

    if (!arquivo) throw new BadRequestException('Arquivo do comprovante (campo "arquivo") é obrigatório');

    return this.processarComprovante.executar({
      empresaId,
      arquivo: arquivo.buffer,
      mimeType: arquivo.mimetype,
      canal: 'upload',
      enviadoPor: usuarioAtual.id,
    });
  }

  @Post(':id/confirmar')
  @ExigirPermissao('agente_comprovantes:editar')
  async confirmar(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ lancamentoId: string }> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    const lancamentoId = await this.confirmarLancamento.executar(id, empresaId, usuarioAtual.id);
    return { lancamentoId };
  }

  @Post(':id/rejeitar')
  @ExigirPermissao('agente_comprovantes:editar')
  async rejeitar(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ ok: true }> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    await this.rejeitarLancamento.executar(id, empresaId, usuarioAtual.id);
    return { ok: true };
  }

  @Patch(':id/reclassificar')
  @ExigirPermissao('agente_comprovantes:editar')
  async reclassificar(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReclassificarComprovanteDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ ok: true }> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    await this.reclassificarComprovante.executar({
      comprovanteId: id,
      empresaId,
      contaDebitoId: dto.contaDebitoId,
      usuarioId: usuarioAtual.id,
      salvarMapeamento: dto.salvarMapeamento,
    });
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
