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
import { AtualizarConfiguracaoLlmUseCase } from '../aplicacao/casos-de-uso/atualizar-configuracao-llm.usecase';
import { CriarConfiguracaoLlmUseCase } from '../aplicacao/casos-de-uso/criar-configuracao-llm.usecase';
import { GerarCodigoVinculoTelegramUseCase } from '../aplicacao/casos-de-uso/gerar-codigo-vinculo-telegram.usecase';
import { ListarConfiguracoesLlmUseCase, ConfiguracaoLlmParaExibicao } from '../aplicacao/casos-de-uso/listar-configuracoes-llm.usecase';
import { ListarMapeamentosCategoriaUseCase } from '../aplicacao/casos-de-uso/listar-mapeamentos-categoria.usecase';
import { ObterConfiguracaoAgenteEmpresaUseCase } from '../aplicacao/casos-de-uso/obter-configuracao-agente-empresa.usecase';
import { ReordenarConfiguracoesLlmUseCase } from '../aplicacao/casos-de-uso/reordenar-configuracoes-llm.usecase';
import { RemoverConfiguracaoLlmUseCase } from '../aplicacao/casos-de-uso/remover-configuracao-llm.usecase';
import { RemoverMapeamentoCategoriaUseCase } from '../aplicacao/casos-de-uso/remover-mapeamento-categoria.usecase';
import { SalvarConfiguracaoAgenteEmpresaUseCase } from '../aplicacao/casos-de-uso/salvar-configuracao-agente-empresa.usecase';
import { SalvarMapeamentoCategoriaUseCase } from '../aplicacao/casos-de-uso/salvar-mapeamento-categoria.usecase';
import { ConfiguracaoAgenteEmpresa, ConfiguracaoLlmEmpresa } from '../dominio/configuracao-agente-comprovantes';
import { MapeamentoCategoriaConta } from '../aplicacao/portas/mapeamentos-categoria-conta-repositorio.port';
import { ListarModelosLlmService } from '../../common/llm/listar-modelos-llm.service';
import { AtualizarConfiguracaoLlmDto } from './dto/atualizar-configuracao-llm.dto';
import { CriarConfiguracaoLlmDto } from './dto/criar-configuracao-llm.dto';
import { ReordenarConfiguracoesLlmDto } from './dto/reordenar-configuracoes-llm.dto';
import { SalvarConfiguracaoAgenteDto } from './dto/salvar-configuracao-agente.dto';
import { SalvarMapeamentoCategoriaDto } from './dto/salvar-mapeamento-categoria.dto';
import { TestarChaveLlmDto } from './dto/testar-chave-llm.dto';

/**
 * Tela de configuração self-service: empresa, contador dono, ou plataforma configuram o
 * agente da PRÓPRIA empresa -- gate de posse é `temPosseDaEmpresa` (mesmo nível de
 * `visualizar` do resto do sistema), não o `exigirPosseDeContador` mais restrito usado em
 * contas_a_pagar. `@ExigirModulo('agente_comprovantes')` decide se a empresa tem direito --
 * admin libera por plano/contador/empresa.
 *
 * `/configuracao` é só o nível empresa (conta padrão + liga/desliga) -- a cadeia de
 * provedores de LLM (Fase 4: múltiplos, com ordem de fallback) vive em `/provedores-llm`.
 * Envio/revisão de comprovante fica em `AgenteComprovantesRevisaoController`.
 */
@Controller('empresas/:empresaId/agente-comprovantes')
@UseGuards(SupabaseAuthGuard, PapeisGuard, PermissoesGuard, ModulosGuard)
@ExigirModulo('agente_comprovantes')
export class AgenteComprovantesConfiguracaoController {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    private readonly obterConfiguracaoEmpresa: ObterConfiguracaoAgenteEmpresaUseCase,
    private readonly salvarConfiguracaoEmpresa: SalvarConfiguracaoAgenteEmpresaUseCase,
    private readonly gerarCodigoVinculo: GerarCodigoVinculoTelegramUseCase,
    private readonly listarMapeamentos: ListarMapeamentosCategoriaUseCase,
    private readonly salvarMapeamento: SalvarMapeamentoCategoriaUseCase,
    private readonly removerMapeamento: RemoverMapeamentoCategoriaUseCase,
    private readonly listarConfiguracoesLlm: ListarConfiguracoesLlmUseCase,
    private readonly criarConfiguracaoLlm: CriarConfiguracaoLlmUseCase,
    private readonly atualizarConfiguracaoLlm: AtualizarConfiguracaoLlmUseCase,
    private readonly removerConfiguracaoLlm: RemoverConfiguracaoLlmUseCase,
    private readonly reordenarConfiguracoesLlm: ReordenarConfiguracoesLlmUseCase,
    private readonly listarModelosLlm: ListarModelosLlmService,
  ) {}

  /** Conecta no provedor com a chave informada e devolve os modelos reais disponíveis -- valida a chave antes de cadastrar um provedor na cadeia. */
  @Post('provedores-llm/testar-chave')
  @ExigirPermissao('agente_comprovantes:editar')
  async testarChaveProvedor(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Body() dto: TestarChaveLlmDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ modelos: string[] }> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    const modelos = await this.listarModelosLlm.executar(dto.provedorLlm, dto.chaveApi);
    return { modelos };
  }

  @Get('configuracao')
  @ExigirPermissao('agente_comprovantes:visualizar')
  async obter(@Param('empresaId', ParseUUIDPipe) empresaId: string, @UsuarioAtual() usuarioAtual: UsuarioAutenticado): Promise<ConfiguracaoAgenteEmpresa | null> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.obterConfiguracaoEmpresa.executar(empresaId);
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

    await this.salvarConfiguracaoEmpresa.executar({
      empresaId,
      contaCaixaBancoPadraoId: dto.contaCaixaBancoPadraoId ?? null,
      ativo: dto.ativo,
      atualizadoPor: usuarioAtual.id,
    });

    return { ok: true };
  }

  @Get('provedores-llm')
  @ExigirPermissao('agente_comprovantes:visualizar')
  async listarProvedores(@Param('empresaId', ParseUUIDPipe) empresaId: string, @UsuarioAtual() usuarioAtual: UsuarioAutenticado): Promise<ConfiguracaoLlmParaExibicao[]> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.listarConfiguracoesLlm.executar(empresaId);
  }

  @Post('provedores-llm')
  @ExigirPermissao('agente_comprovantes:editar')
  async criarProvedor(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Body() dto: CriarConfiguracaoLlmDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<ConfiguracaoLlmEmpresa> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.criarConfiguracaoLlm.executar({
      empresaId,
      provedorLlm: dto.provedorLlm,
      modelo: dto.modelo ?? null,
      chaveApi: dto.chaveApi,
      atualizadoPor: usuarioAtual.id,
    });
  }

  // Precisa vir ANTES de 'provedores-llm/:id' -- Nest casa rotas na ordem de declaração pro
  // mesmo verbo (PATCH); 'reordenar' depois do :id faria o Nest tratar "reordenar" como id.
  @Patch('provedores-llm/reordenar')
  @ExigirPermissao('agente_comprovantes:editar')
  async reordenarProvedores(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Body() dto: ReordenarConfiguracoesLlmDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ ok: true }> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    await this.reordenarConfiguracoesLlm.executar(empresaId, dto.itens);
    return { ok: true };
  }

  @Patch('provedores-llm/:id')
  @ExigirPermissao('agente_comprovantes:editar')
  async atualizarProvedor(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AtualizarConfiguracaoLlmDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<ConfiguracaoLlmEmpresa> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.atualizarConfiguracaoLlm.executar({
      id,
      empresaId,
      provedorLlm: dto.provedorLlm,
      modelo: dto.modelo,
      chaveApi: dto.chaveApi,
      ativo: dto.ativo,
      atualizadoPor: usuarioAtual.id,
    });
  }

  @Delete('provedores-llm/:id')
  @ExigirPermissao('agente_comprovantes:editar')
  async removerProvedor(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ ok: true }> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    await this.removerConfiguracaoLlm.executar(id, empresaId);
    return { ok: true };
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
