import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { Papeis } from '../../auth/apresentacao/decorators/papeis.decorator';
import { UsuarioAtual } from '../../auth/apresentacao/decorators/usuario-atual.decorator';
import { PapeisGuard } from '../../auth/apresentacao/guards/papeis.guard';
import { SupabaseAuthGuard } from '../../auth/apresentacao/guards/supabase-auth.guard';
import { UsuarioAutenticado } from '../../auth/apresentacao/tipos/requisicao-autenticada';
import { Papel } from '../../auth/dominio/papel';
import { AprovarFonteUseCase } from '../aplicacao/casos-de-uso/aprovar-fonte.usecase';
import { AtualizarAgenteUseCase } from '../aplicacao/casos-de-uso/atualizar-agente.usecase';
import { CadastrarFonteUseCase } from '../aplicacao/casos-de-uso/cadastrar-fonte.usecase';
import { ConfigurarContextoPermitidoUseCase } from '../aplicacao/casos-de-uso/configurar-contexto-permitido.usecase';
import { CriarAgenteUseCase } from '../aplicacao/casos-de-uso/criar-agente.usecase';
import { ListarAgentesUseCase } from '../aplicacao/casos-de-uso/listar-agentes.usecase';
import { Agente } from '../dominio/agente';
import { AgenteContextoPermitido } from '../dominio/agente-contexto-permitido';
import { AgenteFonte } from '../dominio/agente-fonte';
import { AtualizarAgenteDto } from './dto/atualizar-agente.dto';
import { CadastrarFonteDto } from './dto/cadastrar-fonte.dto';
import { ConfigurarContextoPermitidoDto } from './dto/configurar-contexto-permitido.dto';
import { CriarAgenteDto } from './dto/criar-agente.dto';

/**
 * Catálogo de agentes + fontes + allowlist de contexto -- cadastro é 100% SUPER_ADMIN
 * (mesmo nível de precos_servicos/papeis). Leitura aberta a qualquer autenticado, mesmo
 * padrão de PlanosController (catálogo é transparente, só a escrita é restrita).
 */
@Controller('agentes')
@UseGuards(SupabaseAuthGuard, PapeisGuard)
export class AgentesAdminController {
  constructor(
    private readonly criarAgente: CriarAgenteUseCase,
    private readonly listarAgentes: ListarAgentesUseCase,
    private readonly atualizarAgente: AtualizarAgenteUseCase,
    private readonly cadastrarFonte: CadastrarFonteUseCase,
    private readonly aprovarFonte: AprovarFonteUseCase,
    private readonly configurarContextoPermitido: ConfigurarContextoPermitidoUseCase,
  ) {}

  @Get()
  async listar(@Query('somenteAtivos') somenteAtivos: string | undefined): Promise<Agente[]> {
    return this.listarAgentes.executar(somenteAtivos !== 'false');
  }

  @Post()
  @Papeis(Papel.SUPER_ADMIN)
  async criar(@Body() dto: CriarAgenteDto, @UsuarioAtual() usuarioAtual: UsuarioAutenticado): Promise<Agente> {
    return this.criarAgente.executar({ ...dto, criadoPor: usuarioAtual.id });
  }

  @Patch(':id')
  @Papeis(Papel.SUPER_ADMIN)
  async atualizar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: AtualizarAgenteDto): Promise<Agente> {
    return this.atualizarAgente.executar(id, dto);
  }

  @Post(':id/fontes')
  @Papeis(Papel.SUPER_ADMIN)
  async criarFonte(@Param('id', ParseUUIDPipe) agenteId: string, @Body() dto: CadastrarFonteDto): Promise<AgenteFonte> {
    return this.cadastrarFonte.executar({ agenteId, tipo: dto.tipo, url: dto.url ?? null, conteudoRef: dto.conteudoRef ?? null });
  }

  @Post(':id/fontes/:fonteId/aprovar')
  @Papeis(Papel.SUPER_ADMIN)
  async aprovarFonteDoAgente(
    @Param('fonteId', ParseUUIDPipe) fonteId: string,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<AgenteFonte> {
    return this.aprovarFonte.executar(fonteId, usuarioAtual.id);
  }

  @Post(':id/contexto-permitido')
  @Papeis(Papel.SUPER_ADMIN)
  async cadastrarContextoPermitido(
    @Param('id', ParseUUIDPipe) agenteId: string,
    @Body() dto: ConfigurarContextoPermitidoDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ): Promise<AgenteContextoPermitido> {
    return this.configurarContextoPermitido.executar(agenteId, dto.tabelaPermitida, dto.colunasPermitidas, usuarioAtual.id);
  }
}
