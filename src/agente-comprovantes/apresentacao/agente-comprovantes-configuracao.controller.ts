import { Body, Controller, Delete, ForbiddenException, Get, Inject, NotFoundException, Param, ParseUUIDPipe, Patch, Post, Put, UseGuards } from '@nestjs/common';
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
import { ConfiguracaoAgenteParaExibicao, ObterConfiguracaoAgenteUseCase } from '../aplicacao/casos-de-uso/obter-configuracao-agente.usecase';
import { SalvarConfiguracaoAgenteUseCase } from '../aplicacao/casos-de-uso/salvar-configuracao-agente.usecase';
import { GerarCodigoVinculoTelegramUseCase } from '../aplicacao/casos-de-uso/gerar-codigo-vinculo-telegram.usecase';
import { ListarMapeamentosCategoriaUseCase } from '../aplicacao/casos-de-uso/listar-mapeamentos-categoria.usecase';
import { SalvarMapeamentoCategoriaUseCase } from '../aplicacao/casos-de-uso/salvar-mapeamento-categoria.usecase';
import { RemoverMapeamentoCategoriaUseCase } from '../aplicacao/casos-de-uso/remover-mapeamento-categoria.usecase';
import { MapeamentoCategoriaConta } from '../aplicacao/portas/mapeamentos-categoria-conta-repositorio.port';
import { SalvarConfiguracaoAgenteDto } from './dto/salvar-configuracao-agente.dto';
import { SalvarMapeamentoCategoriaDto } from './dto/salvar-mapeamento-categoria.dto';

/**
 * Tela de configuração self-service: empresa, contador dono, ou plataforma configuram o
 * provedor de LLM + vínculo Telegram da PRÓPRIA empresa -- gate de posse é `temPosseDaEmpresa`
 * (mesmo nível de `visualizar` do resto do sistema), não o `exigirPosseDeContador` mais
 * restrito usado em contas_a_pagar (lá é trabalho de escritório contábil; aqui é o próprio
 * dono/empresário quem configura). `@ExigirModulo('agente_comprovantes')` é quem decide se a
 * empresa tem direito -- admin libera por plano/contador/empresa, mesmo mecanismo de
 * 'fiscal_basico' etc.
 *
 * Envio/revisão de comprovante (upload, Telegram, confirmar/rejeitar) fica em
 * `AgenteComprovantesRevisaoController` -- substituiu o endpoint temporário
 * `testar-extracao` da Fase 1, que não existe mais.
 */
@Controller('empresas/:empresaId/agente-comprovantes')
@UseGuards(SupabaseAuthGuard, PapeisGuard, PermissoesGuard, ModulosGuard)
@ExigirModulo('agente_comprovantes')
export class AgenteComprovantesConfiguracaoController {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    private readonly obterConfiguracao: ObterConfiguracaoAgenteUseCase,
    private readonly salvarConfiguracao: SalvarConfiguracaoAgenteUseCase,
    private readonly gerarCodigoVinculo: GerarCodigoVinculoTelegramUseCase,
    private readonly listarMapeamentos: ListarMapeamentosCategoriaUseCase,
    private readonly salvarMapeamento: SalvarMapeamentoCategoriaUseCase,
    private readonly removerMapeamento: RemoverMapeamentoCategoriaUseCase,
  ) {}

  @Get('configuracao')
  @ExigirPermissao('agente_comprovantes:visualizar')
  async obter(@Param('empresaId', ParseUUIDPipe) empresaId: string, @UsuarioAtual() usuarioAtual: UsuarioAutenticado): Promise<ConfiguracaoAgenteParaExibicao | null> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.obterConfiguracao.executar(empresaId);
  }

  @Patch('configuracao')
  @ExigirPermissao('agente_comprovantes:editar')
  async salvar(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Body() dto: SalvarConfiguracaoAgenteDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ ok: true }> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);

    await this.salvarConfiguracao.executar({
      empresaId,
      provedorLlm: dto.provedorLlm,
      chaveApi: dto.chaveApi,
      contaCaixaBancoPadraoId: dto.contaCaixaBancoPadraoId ?? null,
      ativo: dto.ativo,
      atualizadoPor: usuarioAtual.id,
    });

    return { ok: true };
  }

  @Post('telegram/gerar-codigo')
  @ExigirPermissao('agente_comprovantes:editar')
  async gerarCodigo(@Param('empresaId', ParseUUIDPipe) empresaId: string, @UsuarioAtual() usuarioAtual: UsuarioAutenticado) {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.gerarCodigoVinculo.executar(empresaId, usuarioAtual.id);
  }

  @Get('mapeamentos')
  @ExigirPermissao('agente_comprovantes:visualizar')
  async listarMapeamentosRota(@Param('empresaId', ParseUUIDPipe) empresaId: string, @UsuarioAtual() usuarioAtual: UsuarioAutenticado): Promise<MapeamentoCategoriaConta[]> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.listarMapeamentos.executar(empresaId);
  }

  @Put('mapeamentos')
  @ExigirPermissao('agente_comprovantes:editar')
  async salvarMapeamentoRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Body() dto: SalvarMapeamentoCategoriaDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<MapeamentoCategoriaConta> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.salvarMapeamento.executar({ empresaId, categoria: dto.categoria, contaId: dto.contaId, palavrasChave: dto.palavrasChave, criadoPor: usuarioAtual.id });
  }

  @Delete('mapeamentos/:id')
  @ExigirPermissao('agente_comprovantes:editar')
  async removerMapeamentoRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ ok: true }> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    await this.removerMapeamento.executar(id, empresaId);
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
