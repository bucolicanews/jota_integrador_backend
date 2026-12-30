import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Inject,
  InternalServerErrorException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Papeis } from '../../auth/apresentacao/decorators/papeis.decorator';
import { UsuarioAtual } from '../../auth/apresentacao/decorators/usuario-atual.decorator';
import { PapeisGuard } from '../../auth/apresentacao/guards/papeis.guard';
import { SupabaseAuthGuard } from '../../auth/apresentacao/guards/supabase-auth.guard';
import { UsuarioAutenticado } from '../../auth/apresentacao/tipos/requisicao-autenticada';
import { ehPapelDePlataforma, Papel } from '../../auth/dominio/papel';
import { SupabaseService } from '../../common/supabase/supabase.service';
import { RedisService } from '../../common/redis/redis.service';
import { AtualizarCredenciaisEmpresaUseCase } from '../aplicacao/casos-de-uso/atualizar-credenciais-empresa.usecase';
import { AtualizarEmpresaUseCase } from '../aplicacao/casos-de-uso/atualizar-empresa.usecase';
import { AtualizarModoAcessoSerproUseCase } from '../aplicacao/casos-de-uso/atualizar-modo-acesso-serpro.usecase';
import { AtualizarModulosLiberadosEmpresaUseCase } from '../aplicacao/casos-de-uso/atualizar-modulos-liberados-empresa.usecase';
import { BloquearEmpresaUseCase } from '../aplicacao/casos-de-uso/bloquear-empresa.usecase';
import { CorrigirCnpjEmpresaUseCase } from '../aplicacao/casos-de-uso/corrigir-cnpj-empresa.usecase';
import { ObterCredenciaisEmpresaUseCase } from '../aplicacao/casos-de-uso/obter-credenciais-empresa.usecase';
import { TransferirCarteiraEmpresaUseCase } from '../aplicacao/casos-de-uso/transferir-carteira-empresa.usecase';
import { DesbloquearEmpresaUseCase } from '../aplicacao/casos-de-uso/desbloquear-empresa.usecase';
import { ListarEmpresasUseCase } from '../aplicacao/casos-de-uso/listar-empresas.usecase';
import { ObterEmpresaInternaUseCase } from '../aplicacao/casos-de-uso/obter-empresa-interna.usecase';
import { ObterEmpresaUseCase } from '../aplicacao/casos-de-uso/obter-empresa.usecase';
import { CredenciaisEmpresa, Empresa } from '../aplicacao/portas/empresas-repositorio.port';
import { AtualizarCredenciaisEmpresaDto } from './dto/atualizar-credenciais-empresa.dto';
import { AtualizarEmpresaDto } from './dto/atualizar-empresa.dto';
import { AtualizarModoAcessoSerproDto } from './dto/atualizar-modo-acesso-serpro.dto';
import { AtualizarModulosLiberadosEmpresaDto } from './dto/atualizar-modulos-liberados-empresa.dto';
import { BloquearEmpresaDto } from './dto/bloquear-empresa.dto';
import { CorrigirCnpjEmpresaDto } from './dto/corrigir-cnpj-empresa.dto';
import { TransferirCarteiraEmpresaDto } from './dto/transferir-carteira-empresa.dto';

@Controller('empresas')
@UseGuards(SupabaseAuthGuard, PapeisGuard)
export class EmpresasController {
  constructor(
    private readonly listarEmpresas: ListarEmpresasUseCase,
    private readonly obterEmpresa: ObterEmpresaUseCase,
    private readonly obterEmpresaInterna: ObterEmpresaInternaUseCase,
    private readonly atualizarEmpresa: AtualizarEmpresaUseCase,
    private readonly atualizarModoAcessoSerpro: AtualizarModoAcessoSerproUseCase,
    private readonly bloquearEmpresa: BloquearEmpresaUseCase,
    private readonly desbloquearEmpresa: DesbloquearEmpresaUseCase,
    private readonly corrigirCnpjEmpresa: CorrigirCnpjEmpresaUseCase,
    private readonly transferirCarteiraEmpresa: TransferirCarteiraEmpresaUseCase,
    private readonly atualizarModulosLiberados: AtualizarModulosLiberadosEmpresaUseCase,
    private readonly atualizarCredenciaisEmpresa: AtualizarCredenciaisEmpresaUseCase,
    private readonly obterCredenciaisEmpresa: ObterCredenciaisEmpresaUseCase,
    private readonly supabase: SupabaseService,
    private readonly redis: RedisService,
  ) {}

  // POST / (criar empresa) mudou de dono -- agora é CadastroEmpresaController, que exige
  // plano+cobrança+login do cliente junto (obrigatório, ver CadastrarEmpresaComPlanoUseCase).
  // Continua sendo a mesma rota pública `POST /empresas`, só que noutro módulo (Nest roteia
  // por path+método, não por módulo -- não precisa os dois controllers concordarem nisso).

  /**
   * SUPER_ADMIN sem `contadorId` lista TODAS as empresas do sistema (qualquer contador,
   * incluindo interna_plataforma) -- seletor de empresa do admin no Header. Com
   * `contadorId`, filtra igual ao contador (carteira de um só). Contador/operador sempre
   * usa o próprio vínculo do token, nunca o que vier na query.
   *
   * Sem `@Papeis(...)` de propósito -- o corpo já resolve pelo vínculo real
   * (`usuarioAtual.contadorId`), nunca pelo nome do papel; uma lista fixa de nomes aqui
   * bloqueava com 403 qualquer papel CUSTOMIZADO de escopo contador antes mesmo de chegar
   * nessa checagem (sem conseguir listar a própria carteira, MenuLateral/Header nunca
   * resolviam `empresaId`, nada de dado nenhum carregava).
   */
  @Get()
  async listar(
    @Query('contadorId') contadorIdConsulta: string | undefined,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<Empresa[]> {
    // Qualquer escopo plataforma (SUPER_ADMIN, ADMIN_FINANCEIRO/ADMIN_SUPORTE, ou papel
    // customizado criado em /admin/papeis) pode listar TODAS as empresas do sistema --
    // mesmo filtro opcional por contadorId que o SUPER_ADMIN sempre teve. Gate real de
    // "quem pode ver isso" é a permissão `carteira_empresas:visualizar` (ou o menu nem
    // mostra o link), não o papel em si.
    if (ehPapelDePlataforma(usuarioAtual.escopo)) {
      return this.listarEmpresas.executar(contadorIdConsulta ?? null);
    }

    if (!usuarioAtual.contadorId) {
      return [];
    }

    return this.listarEmpresas.executar(usuarioAtual.contadorId);
  }

  /**
   * Workspace fixo de quem não navega por carteira: plataforma cai na "interna_plataforma",
   * contador dono/operador cai na própria "interna_contador" -- sem query params, resolvido
   * só pelo papel/vínculo do token (nunca pelo que o cliente informar).
   */
  // Sem `@Papeis(...)` de propósito, mesmo motivo de `listar()` acima -- o corpo já resolve
  // só por `escopo`/`contadorId` do token, nunca pelo nome do papel.
  @Get('interna')
  async obterInterna(@UsuarioAtual() usuarioAtual: UsuarioAutenticado): Promise<Empresa> {
    return this.obterEmpresaInterna.executar({
      escopo: usuarioAtual.escopo,
      contadorId: usuarioAtual.contadorId,
    });
  }

  @Get(':id')
  async obter(
    @Param('id', ParseUUIDPipe) id: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<Empresa> {
    const empresa = await this.obterEmpresa.executar(id);
    this.exigirPosse(usuarioAtual, empresa);
    return empresa;
  }

  @Patch(':id')
  async atualizar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AtualizarEmpresaDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ ok: true }> {
    const empresa = await this.obterEmpresa.executar(id);
    this.exigirPosse(usuarioAtual, empresa);

    await this.atualizarEmpresa.executar(id, {
      razaoSocial: dto.razaoSocial,
      nomeFantasia: dto.nomeFantasia,
      regimeTributario: dto.regimeTributario,
      tipoPessoa: dto.tipoPessoa,
      crc: dto.crc,
      apuracaoIbsCbsHibrida: dto.apuracaoIbsCbsHibrida,
      inscricaoMunicipal: dto.inscricaoMunicipal,
      codigoMunicipio: dto.codigoMunicipio,
      cnaePrincipal: dto.cnaePrincipal,
      regimeEspecialTributacao: dto.regimeEspecialTributacao,
      regimeApuracaoSimplesNacional: dto.regimeApuracaoSimplesNacional,
      cep: dto.cep,
      endereco: dto.endereco,
      numero: dto.numero,
      complemento: dto.complemento,
      bairro: dto.bairro,
      cidade: dto.cidade,
      estado: dto.estado,
    });
    return { ok: true };
  }

  /** Correção pontual de CNPJ cadastrado errado -- fora do `atualizar()` normal de propósito (ação sensível, sempre auditada). Só admin ou o contador dono da carteira, nunca a própria empresa. */
  @Patch(':id/cnpj')
  @Papeis(Papel.SUPER_ADMIN, Papel.ADMIN_FINANCEIRO, Papel.ADMIN_SUPORTE, Papel.CONTADOR_DONO)
  async corrigirCnpj(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CorrigirCnpjEmpresaDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ ok: true }> {
    const empresa = await this.obterEmpresa.executar(id);
    this.exigirPosseDeContador(usuarioAtual, empresa);

    await this.corrigirCnpjEmpresa.executar(id, dto.cnpj, usuarioAtual.id);
    return { ok: true };
  }

  /** Mover empresa pra outra carteira -- só SUPER_ADMIN, sempre auditada. Contador (nem o antigo, nem o novo) nunca chega aqui. */
  @Patch(':id/contador')
  @Papeis(Papel.SUPER_ADMIN)
  async transferirCarteira(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TransferirCarteiraEmpresaDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ ok: true }> {
    await this.transferirCarteiraEmpresa.executar(id, dto.contadorId, usuarioAtual.id);
    return { ok: true };
  }

  /**
   * Senhas de portais externos (prefeitura/SERPRO/Simples/Sisgat) -- decifradas aqui
   * porque o próprio dono/contador precisa delas em texto claro pra logar fora da
   * plataforma. Mesma guarda de posse do resto de /empresas (nunca outro contador/empresa).
   */
  @Get(':id/credenciais')
  async credenciais(
    @Param('id', ParseUUIDPipe) id: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<CredenciaisEmpresa> {
    const empresa = await this.obterEmpresa.executar(id);
    this.exigirPosse(usuarioAtual, empresa);

    return this.obterCredenciaisEmpresa.executar(id);
  }

  @Patch(':id/credenciais')
  async atualizarCredenciais(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AtualizarCredenciaisEmpresaDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ ok: true }> {
    const empresa = await this.obterEmpresa.executar(id);
    this.exigirPosse(usuarioAtual, empresa);

    await this.atualizarCredenciaisEmpresa.executar(id, dto, usuarioAtual.id);
    return { ok: true };
  }

  @Get(':id/modulos')
  async modulosLiberados(
    @Param('id', ParseUUIDPipe) id: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ modulos: string[] }> {
    const empresa = await this.obterEmpresa.executar(id);
    this.exigirPosse(usuarioAtual, empresa);

    // Cache de EXIBIÇÃO (useModulosLicenciados, decide o que o MenuLateral mostra) --
    // TTL curto em vez de invalidação explícita, mesmo motivo/mesmo padrão de
    // ListarPermissoesUsuarioUseCase. Nunca usado pra decisão de autorização de verdade.
    const chaveCache = `modulos:empresa:${id}`;
    const emCache = await this.redis.obter<string[]>(chaveCache);
    if (emCache) return { modulos: emCache };

    const { data, error } = await this.supabase.admin.rpc('empresa_modulos_liberados', { p_empresa_id: id });
    if (error) throw new InternalServerErrorException(`Falha ao consultar módulos liberados: ${error.message}`);
    const modulos = (data as string[]) ?? [];

    await this.redis.definir(chaveCache, modulos, 30);
    return { modulos };
  }

  /** Admin-only -- override aditivo sobre planos.modulos (via assinatura), só efeito em
   * empresa tipo='cliente'. Nunca revoga o que o plano já concede, só soma. */
  @Patch(':id/modulos-liberados')
  @Papeis(Papel.SUPER_ADMIN, Papel.ADMIN_FINANCEIRO, Papel.ADMIN_SUPORTE)
  async atualizarModulosLiberadosRota(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AtualizarModulosLiberadosEmpresaDto,
  ): Promise<Empresa> {
    return this.atualizarModulosLiberados.executar(id, dto.modulos);
  }

  @Patch(':id/modo-acesso-serpro')
  async atualizarModoAcesso(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AtualizarModoAcessoSerproDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ ok: true }> {
    const empresa = await this.obterEmpresa.executar(id);
    this.exigirPosse(usuarioAtual, empresa);

    await this.atualizarModoAcessoSerpro.executar(id, dto.modoAcessoSerpro);
    return { ok: true };
  }

  @Post(':id/bloquear')
  @Papeis(Papel.SUPER_ADMIN, Papel.CONTADOR_DONO)
  async bloquear(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: BloquearEmpresaDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ ok: true }> {
    const empresa = await this.obterEmpresa.executar(id);
    this.exigirPosseDeContador(usuarioAtual, empresa);

    await this.bloquearEmpresa.executar(id, dto.motivo, usuarioAtual.id);
    return { ok: true };
  }

  @Post(':id/desbloquear')
  @Papeis(Papel.SUPER_ADMIN, Papel.CONTADOR_DONO)
  async desbloquear(
    @Param('id', ParseUUIDPipe) id: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<{ ok: true }> {
    const empresa = await this.obterEmpresa.executar(id);
    this.exigirPosseDeContador(usuarioAtual, empresa);

    await this.desbloquearEmpresa.executar(id, usuarioAtual.id);
    return { ok: true };
  }

  /** Contador dono ou usuário da própria empresa (ou plataforma) -- leitura/edição básica. */
  private exigirPosse(usuarioAtual: UsuarioAutenticado, empresa: Empresa): void {
    if (ehPapelDePlataforma(usuarioAtual.escopo)) {
      return;
    }
    const ehContadorDono = usuarioAtual.contadorId !== null && usuarioAtual.contadorId === empresa.contadorId;
    const ehDaPropriaEmpresa = usuarioAtual.empresaId !== null && usuarioAtual.empresaId === empresa.id;

    if (!ehContadorDono && !ehDaPropriaEmpresa) {
      throw new ForbiddenException('Sem autoridade sobre esta empresa');
    }
  }

  /**
   * Bloqueio/desbloqueio: só o contador dono ou a plataforma -- nunca o próprio
   * empresário (não faz sentido a empresa se autobloquear, ver docs/BANCO_DE_DADOS.md §7).
   */
  private exigirPosseDeContador(usuarioAtual: UsuarioAutenticado, empresa: Empresa): void {
    if (ehPapelDePlataforma(usuarioAtual.escopo) && empresa.tipo === 'interna_plataforma') {
      return;
    }
    if (usuarioAtual.contadorId !== empresa.contadorId) {
      throw new ForbiddenException('Sem autoridade sobre esta empresa');
    }
  }
}
