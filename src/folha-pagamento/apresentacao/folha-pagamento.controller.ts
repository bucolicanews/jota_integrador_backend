import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  Inject,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { memoryStorage } from 'multer';
import { ExigirPermissao } from '../../auth/apresentacao/decorators/exigir-permissao.decorator';
import { UsuarioAtual } from '../../auth/apresentacao/decorators/usuario-atual.decorator';
import { PapeisGuard } from '../../auth/apresentacao/guards/papeis.guard';
import { PermissoesGuard } from '../../auth/apresentacao/guards/permissoes.guard';
import { SupabaseAuthGuard } from '../../auth/apresentacao/guards/supabase-auth.guard';
import { UsuarioAutenticado } from '../../auth/apresentacao/tipos/requisicao-autenticada';
import { Papel } from '../../auth/dominio/papel';
import { Empresa, EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../empresas/aplicacao/portas/empresas-repositorio.port';
import { temPosseDaEmpresa } from '../../empresas/dominio/empresa';
import { AnexarDocumentoFuncionarioUseCase } from '../aplicacao/casos-de-uso/anexar-documento-funcionario.usecase';
import { AtualizarFuncionarioUseCase } from '../aplicacao/casos-de-uso/atualizar-funcionario.usecase';
import { AtualizarRubricaFolhaUseCase } from '../aplicacao/casos-de-uso/atualizar-rubrica-folha.usecase';
import { BuscarConfiguracaoFolhaUseCase } from '../aplicacao/casos-de-uso/buscar-configuracao-folha.usecase';
import { BuscarConfiguracaoLancamentosFolhaUseCase } from '../aplicacao/casos-de-uso/buscar-configuracao-lancamentos-folha.usecase';
import { CalcularFolhaMensalUseCase } from '../aplicacao/casos-de-uso/calcular-folha-mensal.usecase';
import { CriarFuncionarioComAcessoUseCase, ResultadoCriarFuncionarioComAcesso } from '../aplicacao/casos-de-uso/criar-funcionario-com-acesso.usecase';
import { CriarRubricaFixaFuncionarioUseCase } from '../aplicacao/casos-de-uso/criar-rubrica-fixa-funcionario.usecase';
import { CriarRubricaFolhaUseCase } from '../aplicacao/casos-de-uso/criar-rubrica-folha.usecase';
import { CriarTabelaTributariaAdminUseCase } from '../aplicacao/casos-de-uso/criar-tabela-tributaria-admin.usecase';
import { DesativarFuncionarioUseCase } from '../aplicacao/casos-de-uso/desativar-funcionario.usecase';
import { DesativarRubricaFixaFuncionarioUseCase } from '../aplicacao/casos-de-uso/desativar-rubrica-fixa-funcionario.usecase';
import { DesativarRubricaFolhaUseCase } from '../aplicacao/casos-de-uso/desativar-rubrica-folha.usecase';
import { EncerrarVigenciaTabelaTributariaAdminUseCase } from '../aplicacao/casos-de-uso/encerrar-vigencia-tabela-tributaria-admin.usecase';
import { FecharFolhaMensalUseCase } from '../aplicacao/casos-de-uso/fechar-folha-mensal.usecase';
import { ListarDocumentosFuncionarioUseCase } from '../aplicacao/casos-de-uso/listar-documentos-funcionario.usecase';
import { ListarFolhasMensalUseCase } from '../aplicacao/casos-de-uso/listar-folhas-mensal.usecase';
import { ListarFuncionariosUseCase } from '../aplicacao/casos-de-uso/listar-funcionarios.usecase';
import { ListarRubricasFixasFuncionarioUseCase } from '../aplicacao/casos-de-uso/listar-rubricas-fixas-funcionario.usecase';
import { ListarRubricasFolhaUseCase } from '../aplicacao/casos-de-uso/listar-rubricas-folha.usecase';
import { ListarTabelasTributariasAdminUseCase } from '../aplicacao/casos-de-uso/listar-tabelas-tributarias-admin.usecase';
import { ObterDocumentoFuncionarioUseCase } from '../aplicacao/casos-de-uso/obter-documento-funcionario.usecase';
import { RemoverDocumentoFuncionarioUseCase } from '../aplicacao/casos-de-uso/remover-documento-funcionario.usecase';
import { SalvarConfiguracaoFolhaUseCase } from '../aplicacao/casos-de-uso/salvar-configuracao-folha.usecase';
import { SalvarConfiguracaoLancamentosFolhaUseCase } from '../aplicacao/casos-de-uso/salvar-configuracao-lancamentos-folha.usecase';
import { ConfiguracaoFolhaPagamento } from '../aplicacao/portas/configuracoes-folha-repositorio.port';
import { ConfiguracaoLancamentosFolha } from '../aplicacao/portas/configuracoes-lancamentos-folha-repositorio.port';
import { FolhaPagamento } from '../aplicacao/portas/folha-pagamento-repositorio.port';
import { DocumentoFuncionario } from '../aplicacao/portas/funcionario-documentos-repositorio.port';
import { FuncionarioRubricaFixa } from '../aplicacao/portas/funcionario-rubricas-fixas-repositorio.port';
import { Funcionario } from '../aplicacao/portas/funcionarios-repositorio.port';
import { RubricaFolha } from '../aplicacao/portas/rubricas-folha-repositorio.port';
import { TabelaTributariaAdmin } from '../aplicacao/portas/tabelas-tributarias-admin-repositorio.port';
import { TipoTabelaTributaria } from '../aplicacao/portas/tabelas-tributarias-repositorio.port';
import { AnexarDocumentoFuncionarioDto } from './dto/anexar-documento-funcionario.dto';
import { AtualizarFuncionarioDto } from './dto/atualizar-funcionario.dto';
import { AtualizarRubricaFolhaDto } from './dto/atualizar-rubrica-folha.dto';
import { CalcularFolhaDto } from './dto/calcular-folha.dto';
import { CriarFuncionarioDto } from './dto/criar-funcionario.dto';
import { CriarRubricaFixaFuncionarioDto } from './dto/criar-rubrica-fixa-funcionario.dto';
import { CriarRubricaFolhaDto } from './dto/criar-rubrica-folha.dto';
import { CriarTabelaTributariaAdminDto } from './dto/criar-tabela-tributaria-admin.dto';
import { EncerrarVigenciaTabelaTributariaDto } from './dto/encerrar-vigencia-tabela-tributaria.dto';
import { ListarFolhasDto } from './dto/listar-folhas.dto';
import { SalvarConfiguracaoFolhaDto } from './dto/salvar-configuracao-folha.dto';
import { SalvarConfiguracaoLancamentosFolhaDto } from './dto/salvar-configuracao-lancamentos-folha.dto';

@Controller('empresas/:empresaId/folha-pagamento')
@UseGuards(SupabaseAuthGuard, PapeisGuard, PermissoesGuard)
export class FolhaPagamentoController {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    private readonly criarFuncionarioComAcesso: CriarFuncionarioComAcessoUseCase,
    private readonly listarFuncionarios: ListarFuncionariosUseCase,
    private readonly atualizarFuncionario: AtualizarFuncionarioUseCase,
    private readonly desativarFuncionario: DesativarFuncionarioUseCase,
    private readonly buscarConfiguracaoFolha: BuscarConfiguracaoFolhaUseCase,
    private readonly salvarConfiguracaoFolha: SalvarConfiguracaoFolhaUseCase,
    private readonly buscarConfiguracaoLancamentos: BuscarConfiguracaoLancamentosFolhaUseCase,
    private readonly salvarConfiguracaoLancamentos: SalvarConfiguracaoLancamentosFolhaUseCase,
    private readonly calcularFolhaMensal: CalcularFolhaMensalUseCase,
    private readonly fecharFolhaMensal: FecharFolhaMensalUseCase,
    private readonly listarFolhas: ListarFolhasMensalUseCase,
    private readonly criarRubrica: CriarRubricaFolhaUseCase,
    private readonly listarRubricas: ListarRubricasFolhaUseCase,
    private readonly atualizarRubrica: AtualizarRubricaFolhaUseCase,
    private readonly desativarRubrica: DesativarRubricaFolhaUseCase,
    private readonly criarRubricaFixaFuncionario: CriarRubricaFixaFuncionarioUseCase,
    private readonly listarRubricasFixasFuncionario: ListarRubricasFixasFuncionarioUseCase,
    private readonly desativarRubricaFixaFuncionario: DesativarRubricaFixaFuncionarioUseCase,
    private readonly anexarDocumentoFuncionario: AnexarDocumentoFuncionarioUseCase,
    private readonly listarDocumentosFuncionario: ListarDocumentosFuncionarioUseCase,
    private readonly obterDocumentoFuncionario: ObterDocumentoFuncionarioUseCase,
    private readonly removerDocumentoFuncionario: RemoverDocumentoFuncionarioUseCase,
    private readonly listarTabelasTributarias: ListarTabelasTributariasAdminUseCase,
    private readonly criarTabelaTributaria: CriarTabelaTributariaAdminUseCase,
    private readonly encerrarVigenciaTabelaTributaria: EncerrarVigenciaTabelaTributariaAdminUseCase,
  ) {}

  @Get('funcionarios')
  @ExigirPermissao('folha_pagamento:visualizar')
  async listarFuncionariosRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Query('somenteAtivos') somenteAtivos: string | undefined,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<Funcionario[]> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.listarFuncionarios.executar(empresaId, somenteAtivos === undefined ? undefined : somenteAtivos !== 'false');
  }

  @Post('funcionarios')
  @ExigirPermissao('folha_pagamento:criar')
  async criarFuncionarioRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Body() dto: CriarFuncionarioDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<ResultadoCriarFuncionarioComAcesso> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.criarFuncionarioComAcesso.executar({
      dadosFuncionario: {
        empresaId,
        usuarioId: dto.usuarioId ?? null,
        nome: dto.nome,
        cpf: dto.cpf,
        pis: dto.pis ?? null,
        cargo: dto.cargo ?? null,
        categoriaEsocial: dto.categoriaEsocial ?? null,
        salarioBase: dto.salarioBase,
        qtdeDependentes: dto.qtdeDependentes ?? 0,
        dataAdmissao: dto.dataAdmissao,
        criadoPor: usuarioAtual.id,
        cargaHorariaSemanal: dto.cargaHorariaSemanal ?? null,
        tipoEscala: dto.tipoEscala ?? null,
        diasFolgaFixos: dto.diasFolgaFixos ?? null,
        cbo: dto.cbo ?? null,
        grauInstrucao: dto.grauInstrucao ?? null,
        nacionalidade: dto.nacionalidade ?? null,
        racaCor: dto.racaCor ?? null,
        ctpsNumero: dto.ctpsNumero ?? null,
        ctpsSerie: dto.ctpsSerie ?? null,
        ctpsUf: dto.ctpsUf ?? null,
        tipoAdmissao: dto.tipoAdmissao ?? null,
        enderecoCep: dto.enderecoCep ?? null,
        enderecoLogradouro: dto.enderecoLogradouro ?? null,
        enderecoNumero: dto.enderecoNumero ?? null,
        enderecoComplemento: dto.enderecoComplemento ?? null,
        enderecoBairro: dto.enderecoBairro ?? null,
        enderecoMunicipioCodigoIbge: dto.enderecoMunicipioCodigoIbge ?? null,
        enderecoUf: dto.enderecoUf ?? null,
      },
      acesso: dto.acessoEmail && dto.acessoPapel ? { email: dto.acessoEmail, papel: dto.acessoPapel } : null,
    });
  }

  @Put('funcionarios/:funcionarioId')
  @ExigirPermissao('folha_pagamento:editar')
  async atualizarFuncionarioRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('funcionarioId', ParseUUIDPipe) funcionarioId: string,
    @Body() dto: AtualizarFuncionarioDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ ok: true }> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    await this.atualizarFuncionario.executar(funcionarioId, empresaId, dto);
    return { ok: true };
  }

  @Post('funcionarios/:funcionarioId/desativar')
  @HttpCode(204)
  @ExigirPermissao('folha_pagamento:excluir')
  async desativarFuncionarioRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('funcionarioId', ParseUUIDPipe) funcionarioId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<void> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    await this.desativarFuncionario.executar(funcionarioId, empresaId, false);
  }

  @Post('funcionarios/:funcionarioId/reativar')
  @HttpCode(204)
  @ExigirPermissao('folha_pagamento:editar')
  async reativarFuncionarioRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('funcionarioId', ParseUUIDPipe) funcionarioId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<void> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    await this.desativarFuncionario.executar(funcionarioId, empresaId, true);
  }

  @Get('funcionarios/:funcionarioId/rubricas-fixas')
  @ExigirPermissao('folha_pagamento:visualizar')
  async listarRubricasFixasFuncionarioRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('funcionarioId', ParseUUIDPipe) funcionarioId: string,
    @Query('somenteAtivas') somenteAtivas: string | undefined,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<FuncionarioRubricaFixa[]> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.listarRubricasFixasFuncionario.executar(funcionarioId, empresaId, somenteAtivas === undefined ? undefined : somenteAtivas !== 'false');
  }

  @Post('funcionarios/:funcionarioId/rubricas-fixas')
  @ExigirPermissao('folha_pagamento:criar')
  async criarRubricaFixaFuncionarioRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('funcionarioId', ParseUUIDPipe) funcionarioId: string,
    @Body() dto: CriarRubricaFixaFuncionarioDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<FuncionarioRubricaFixa> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.criarRubricaFixaFuncionario.executar(empresaId, {
      funcionarioId,
      rubricaId: dto.rubricaId,
      valor: dto.valor ?? null,
      percentual: dto.percentual ?? null,
      criadoPor: usuarioAtual.id,
    });
  }

  @Post('funcionarios/:funcionarioId/rubricas-fixas/:rubricaFixaId/desativar')
  @HttpCode(204)
  @ExigirPermissao('folha_pagamento:excluir')
  async desativarRubricaFixaFuncionarioRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('funcionarioId', ParseUUIDPipe) funcionarioId: string,
    @Param('rubricaFixaId', ParseUUIDPipe) rubricaFixaId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<void> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    await this.desativarRubricaFixaFuncionario.executar(rubricaFixaId, funcionarioId, empresaId);
  }

  @Get('funcionarios/:funcionarioId/documentos')
  @ExigirPermissao('folha_pagamento:visualizar')
  async listarDocumentosFuncionarioRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('funcionarioId', ParseUUIDPipe) funcionarioId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<DocumentoFuncionario[]> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.listarDocumentosFuncionario.executar(funcionarioId, empresaId);
  }

  @Post('funcionarios/:funcionarioId/documentos')
  @ExigirPermissao('folha_pagamento:criar')
  @UseInterceptors(FileInterceptor('arquivo', { storage: memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } }))
  async anexarDocumentoFuncionarioRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('funcionarioId', ParseUUIDPipe) funcionarioId: string,
    @UploadedFile() arquivo: Express.Multer.File | undefined,
    @Body() dto: AnexarDocumentoFuncionarioDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<DocumentoFuncionario> {
    if (!arquivo) throw new NotFoundException('Nenhum arquivo enviado');
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.anexarDocumentoFuncionario.executar({
      funcionarioId,
      empresaId,
      tipo: dto.tipo,
      nomeOriginal: arquivo.originalname,
      conteudo: arquivo.buffer,
      criadoPor: usuarioAtual.id,
    });
  }

  @Get('funcionarios/:funcionarioId/documentos/:documentoId')
  @ExigirPermissao('folha_pagamento:visualizar')
  async obterDocumentoFuncionarioRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('funcionarioId', ParseUUIDPipe) funcionarioId: string,
    @Param('documentoId', ParseUUIDPipe) documentoId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
    @Res() res: Response,
  ): Promise<void> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    const { nomeArquivo, conteudo } = await this.obterDocumentoFuncionario.executar(documentoId, funcionarioId, empresaId);
    res
      .status(200)
      .set({ 'Content-Disposition': `attachment; filename="${encodeURIComponent(nomeArquivo)}"` })
      .send(conteudo);
  }

  @Delete('funcionarios/:funcionarioId/documentos/:documentoId')
  @HttpCode(204)
  @ExigirPermissao('folha_pagamento:excluir')
  async removerDocumentoFuncionarioRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('funcionarioId', ParseUUIDPipe) funcionarioId: string,
    @Param('documentoId', ParseUUIDPipe) documentoId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<void> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    await this.removerDocumentoFuncionario.executar(documentoId, funcionarioId, empresaId);
  }

  @Get('configuracao')
  @ExigirPermissao('folha_pagamento:visualizar')
  async obterConfiguracaoFolhaRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<ConfiguracaoFolhaPagamento | null> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.buscarConfiguracaoFolha.executar(empresaId);
  }

  @Put('configuracao')
  @ExigirPermissao('folha_pagamento:editar')
  async salvarConfiguracaoFolhaRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Body() dto: SalvarConfiguracaoFolhaDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ ok: true }> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    await this.salvarConfiguracaoFolha.executar({
      empresaId,
      ratAliquotaPercentual: dto.ratAliquotaPercentual ?? null,
      fapAjuste: dto.fapAjuste ?? null,
      terceirosPercentual: dto.terceirosPercentual ?? null,
      anexoSimplesNacional: dto.anexoSimplesNacional ?? null,
      percentualHoraExtra: dto.percentualHoraExtra ?? null,
      atualizadoPor: usuarioAtual.id,
    });
    return { ok: true };
  }

  @Get('configuracao-lancamentos')
  @ExigirPermissao('folha_pagamento:visualizar')
  async obterConfiguracaoLancamentosRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<ConfiguracaoLancamentosFolha | null> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.buscarConfiguracaoLancamentos.executar(empresaId);
  }

  @Put('configuracao-lancamentos')
  @ExigirPermissao('folha_pagamento:editar')
  async salvarConfiguracaoLancamentosRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Body() dto: SalvarConfiguracaoLancamentosFolhaDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ ok: true }> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    await this.salvarConfiguracaoLancamentos.executar({
      empresaId,
      contaDespesaSalarioId: dto.contaDespesaSalarioId,
      contaPassivoSalarioAPagarId: dto.contaPassivoSalarioAPagarId,
      contaDespesaInssId: dto.contaDespesaInssId,
      contaPassivoInssId: dto.contaPassivoInssId,
      contaDespesaIrrfId: dto.contaDespesaIrrfId ?? null,
      contaPassivoIrrfId: dto.contaPassivoIrrfId ?? null,
      contaDespesaFgtsId: dto.contaDespesaFgtsId ?? null,
      contaPassivoFgtsId: dto.contaPassivoFgtsId ?? null,
      contaDespesaInssPatronalId: dto.contaDespesaInssPatronalId ?? null,
      contaPassivoInssPatronalId: dto.contaPassivoInssPatronalId ?? null,
      atualizadoPor: usuarioAtual.id,
    });
    return { ok: true };
  }

  @Post('funcionarios/:funcionarioId/calcular')
  @ExigirPermissao('folha_pagamento:criar')
  async calcularFolhaRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('funcionarioId', ParseUUIDPipe) funcionarioId: string,
    @Body() dto: CalcularFolhaDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<FolhaPagamento> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.calcularFolhaMensal.executar(funcionarioId, empresaId, dto.competencia, usuarioAtual.id, dto.itens);
  }

  @Get()
  @ExigirPermissao('folha_pagamento:visualizar')
  async listarFolhasRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Query() filtro: ListarFolhasDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<FolhaPagamento[]> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.listarFolhas.executar(empresaId, filtro.competencia);
  }

  /** Gera os títulos a pagar; se a empresa não configurou `configuracao-lancamentos` ainda,
   * volta com status `sem_lancamento` -- chamar de novo depois de configurar faz o replay. */
  @Post(':folhaId/fechar')
  @ExigirPermissao('folha_pagamento:editar')
  async fecharFolhaRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('folhaId', ParseUUIDPipe) folhaId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<FolhaPagamento> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.fecharFolhaMensal.executar(folhaId, empresaId, usuarioAtual.id);
  }

  @Get('rubricas')
  @ExigirPermissao('folha_pagamento:visualizar')
  async listarRubricasRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Query('somenteAtivas') somenteAtivas: string | undefined,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<RubricaFolha[]> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.listarRubricas.executar(empresaId, somenteAtivas === undefined ? undefined : somenteAtivas !== 'false');
  }

  @Post('rubricas')
  @ExigirPermissao('folha_pagamento:criar')
  async criarRubricaRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Body() dto: CriarRubricaFolhaDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<RubricaFolha> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.criarRubrica.executar({
      empresaId,
      nome: dto.nome,
      tipo: dto.tipo,
      incideInss: dto.incideInss ?? false,
      incideIrrf: dto.incideIrrf ?? false,
      incideFgts: dto.incideFgts ?? false,
      incideFerias: dto.incideFerias ?? false,
      incideDecimoTerceiro: dto.incideDecimoTerceiro ?? false,
      contaDespesaId: dto.contaDespesaId ?? null,
      contaPassivoId: dto.contaPassivoId ?? null,
      criadoPor: usuarioAtual.id,
    });
  }

  @Put('rubricas/:rubricaId')
  @ExigirPermissao('folha_pagamento:editar')
  async atualizarRubricaRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('rubricaId', ParseUUIDPipe) rubricaId: string,
    @Body() dto: AtualizarRubricaFolhaDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ ok: true }> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    await this.atualizarRubrica.executar(rubricaId, empresaId, dto);
    return { ok: true };
  }

  @Post('rubricas/:rubricaId/desativar')
  @HttpCode(204)
  @ExigirPermissao('folha_pagamento:excluir')
  async desativarRubricaRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('rubricaId', ParseUUIDPipe) rubricaId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<void> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    await this.desativarRubrica.executar(rubricaId, empresaId);
  }

  /** Override opcional por empresa das tabelas INSS/IRRF/FGTS/INSS patronal -- vazio = usa a
   * global. Mesmo caso de uso do admin de plataforma, só com `empresaId` preenchido. */
  @Get('tabelas-tributarias')
  @ExigirPermissao('folha_pagamento:visualizar')
  async listarTabelasTributariasRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Query('tipo') tipo: TipoTabelaTributaria | undefined,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<TabelaTributariaAdmin[]> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosse(usuarioAtual, empresa);
    return this.listarTabelasTributarias.executar(empresaId, tipo);
  }

  @Post('tabelas-tributarias')
  @ExigirPermissao('folha_pagamento:editar')
  async criarTabelaTributariaRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Body() dto: CriarTabelaTributariaAdminDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<TabelaTributariaAdmin> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosseDeContador(usuarioAtual, empresa);
    return this.criarTabelaTributaria.executar({
      empresaId,
      tipo: dto.tipo,
      vigenciaInicio: dto.vigenciaInicio,
      descricao: dto.descricao ?? null,
      parametros: dto.parametros ?? {},
      faixas: (dto.faixas ?? []).map((f) => ({ ordem: f.ordem, valorDe: f.valorDe, valorAte: f.valorAte ?? null, aliquotaPercentual: f.aliquotaPercentual, parcelaDeduzir: f.parcelaDeduzir ?? 0 })),
    });
  }

  @Post('tabelas-tributarias/:id/encerrar-vigencia')
  @ExigirPermissao('folha_pagamento:editar')
  async encerrarVigenciaTabelaTributariaRota(
    @Param('empresaId', ParseUUIDPipe) empresaId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EncerrarVigenciaTabelaTributariaDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ ok: true }> {
    const empresa = await this.buscarEmpresaOuFalhar(empresaId);
    this.exigirPosseDeContador(usuarioAtual, empresa);
    await this.encerrarVigenciaTabelaTributaria.executar(id, dto.vigenciaFim);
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

  /** Override de tabela tributária é trabalho de escritório contábil, igual edição de plano
   * de contas -- o empresário-cliente não configura isso, só lê (ver `exigirPosse` nas rotas
   * GET de tabelas-tributarias). Mesmo critério de `PlanoContasController.exigirPosseDeContador`. */
  private exigirPosseDeContador(usuarioAtual: UsuarioAutenticado, empresa: Empresa): void {
    const ehContadorDono = usuarioAtual.contadorId !== null && usuarioAtual.contadorId === empresa.contadorId;
    const ehPlataformaNaPropria = usuarioAtual.escopo === 'plataforma' && empresa.tipo === 'interna_plataforma';
    if (usuarioAtual.papel !== Papel.SUPER_ADMIN && !ehContadorDono && !ehPlataformaNaPropria) {
      throw new ForbiddenException('Sem autoridade sobre esta empresa');
    }
  }
}
