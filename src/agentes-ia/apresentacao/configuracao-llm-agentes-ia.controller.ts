import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { Papeis } from '../../auth/apresentacao/decorators/papeis.decorator';
import { UsuarioAtual } from '../../auth/apresentacao/decorators/usuario-atual.decorator';
import { PapeisGuard } from '../../auth/apresentacao/guards/papeis.guard';
import { SupabaseAuthGuard } from '../../auth/apresentacao/guards/supabase-auth.guard';
import { UsuarioAutenticado } from '../../auth/apresentacao/tipos/requisicao-autenticada';
import { Papel } from '../../auth/dominio/papel';
import { AtualizarLlmGlobalUseCase } from '../aplicacao/casos-de-uso/atualizar-llm-global.usecase';
import { CriarLlmGlobalUseCase } from '../aplicacao/casos-de-uso/criar-llm-global.usecase';
import { DefinirPrecoTokenUseCase } from '../aplicacao/casos-de-uso/definir-preco-token.usecase';
import { ListarLlmGlobalUseCase } from '../aplicacao/casos-de-uso/listar-llm-global.usecase';
import { ListarPrecosTokenUseCase } from '../aplicacao/casos-de-uso/listar-precos-token.usecase';
import { RemoverLlmGlobalUseCase } from '../aplicacao/casos-de-uso/remover-llm-global.usecase';
import { RemoverPrecoTokenUseCase } from '../aplicacao/casos-de-uso/remover-preco-token.usecase';
import { ListarModelosLlmService } from '../../common/llm/listar-modelos-llm.service';
import { AtualizarLlmGlobalDto } from './dto/atualizar-llm-global.dto';
import { CriarLlmGlobalDto } from './dto/criar-llm-global.dto';
import { DefinirPrecoTokenDto } from './dto/definir-preco-token.dto';
import { TestarChaveLlmDto } from './dto/testar-chave-llm.dto';

/** Cadeia global de LLM (chave da Jota) + preço por token -- só SUPER_ADMIN cadastra/edita, mesmo nível de precos_servicos/papeis. Usado por todo agente sem BYOK ativo (ver AgenteCadeiaLlmService). */
@Controller('agentes-ia')
@UseGuards(SupabaseAuthGuard, PapeisGuard)
export class ConfiguracaoLlmAgentesIaController {
  constructor(
    private readonly criarLlmGlobal: CriarLlmGlobalUseCase,
    private readonly listarLlmGlobal: ListarLlmGlobalUseCase,
    private readonly atualizarLlmGlobal: AtualizarLlmGlobalUseCase,
    private readonly removerLlmGlobal: RemoverLlmGlobalUseCase,
    private readonly definirPrecoToken: DefinirPrecoTokenUseCase,
    private readonly listarPrecosToken: ListarPrecosTokenUseCase,
    private readonly removerPrecoToken: RemoverPrecoTokenUseCase,
    private readonly listarModelosLlm: ListarModelosLlmService,
  ) {}

  /** Conecta no provedor com a chave informada e devolve os modelos reais disponíveis -- valida a chave antes de qualquer cadastro. */
  @Post('llm-global/testar-chave')
  @Papeis(Papel.SUPER_ADMIN)
  async testarChave(@Body() dto: TestarChaveLlmDto): Promise<{ modelos: string[] }> {
    const modelos = await this.listarModelosLlm.executar(dto.provedorLlm, dto.chaveApi);
    return { modelos };
  }

  @Get('llm-global')
  @Papeis(Papel.SUPER_ADMIN)
  async listarGlobal() {
    return this.listarLlmGlobal.executar();
  }

  @Post('llm-global')
  @Papeis(Papel.SUPER_ADMIN)
  async criarGlobal(@Body() dto: CriarLlmGlobalDto, @UsuarioAtual() usuarioAtual: UsuarioAutenticado) {
    return this.criarLlmGlobal.executar({ ...dto, atualizadoPor: usuarioAtual.id });
  }

  @Patch('llm-global/:id')
  @Papeis(Papel.SUPER_ADMIN)
  async atualizarGlobal(@Param('id', ParseUUIDPipe) id: string, @Body() dto: AtualizarLlmGlobalDto, @UsuarioAtual() usuarioAtual: UsuarioAutenticado) {
    return this.atualizarLlmGlobal.executar(id, { ...dto, atualizadoPor: usuarioAtual.id });
  }

  @Delete('llm-global/:id')
  @Papeis(Papel.SUPER_ADMIN)
  async removerGlobal(@Param('id', ParseUUIDPipe) id: string): Promise<{ ok: true }> {
    await this.removerLlmGlobal.executar(id);
    return { ok: true };
  }

  @Get('precos-tokens')
  @Papeis(Papel.SUPER_ADMIN)
  async listarPrecos() {
    return this.listarPrecosToken.executar();
  }

  @Post('precos-tokens')
  @Papeis(Papel.SUPER_ADMIN)
  async definirPreco(@Body() dto: DefinirPrecoTokenDto, @UsuarioAtual() usuarioAtual: UsuarioAutenticado) {
    return this.definirPrecoToken.executar({ ...dto, atualizadoPor: usuarioAtual.id });
  }

  @Delete('precos-tokens/:id')
  @Papeis(Papel.SUPER_ADMIN)
  async removerPreco(@Param('id', ParseUUIDPipe) id: string): Promise<{ ok: true }> {
    await this.removerPrecoToken.executar(id);
    return { ok: true };
  }
}
