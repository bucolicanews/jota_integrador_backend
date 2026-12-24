import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { Papeis } from '../../auth/apresentacao/decorators/papeis.decorator';
import { PapeisGuard } from '../../auth/apresentacao/guards/papeis.guard';
import { SupabaseAuthGuard } from '../../auth/apresentacao/guards/supabase-auth.guard';
import { Papel } from '../../auth/dominio/papel';
import { AtualizarModeloQuadroTarefasUseCase } from '../aplicacao/casos-de-uso/atualizar-modelo-quadro-tarefas.usecase';
import { CriarModeloQuadroTarefasUseCase } from '../aplicacao/casos-de-uso/criar-modelo-quadro-tarefas.usecase';
import { ExcluirModeloQuadroTarefasUseCase } from '../aplicacao/casos-de-uso/excluir-modelo-quadro-tarefas.usecase';
import { ListarModelosQuadroTarefasUseCase } from '../aplicacao/casos-de-uso/listar-modelos-quadro-tarefas.usecase';
import { ModeloQuadroComColunas } from '../aplicacao/portas/modelos-quadro-tarefas-repositorio.port';
import { AtualizarModeloQuadroTarefasDto } from './dto/atualizar-modelo-quadro-tarefas.dto';
import { CriarModeloQuadroTarefasDto } from './dto/criar-modelo-quadro-tarefas.dto';

/**
 * Catálogo GLOBAL (sem empresaId) de modelos de quadro de tarefas -- leitura liberada a
 * qualquer autenticado (precisa aparecer no "usar modelo" de quem cria um quadro, mesmo
 * padrão de PacotesCreditosAvulsosController), escrita restrita ao SUPER_ADMIN.
 */
@Controller('modelos-quadro-tarefas')
@UseGuards(SupabaseAuthGuard, PapeisGuard)
export class ModelosQuadroTarefasController {
  constructor(
    private readonly listarModelos: ListarModelosQuadroTarefasUseCase,
    private readonly criarModelo: CriarModeloQuadroTarefasUseCase,
    private readonly atualizarModelo: AtualizarModeloQuadroTarefasUseCase,
    private readonly excluirModelo: ExcluirModeloQuadroTarefasUseCase,
  ) {}

  @Get()
  async listar(): Promise<ModeloQuadroComColunas[]> {
    return this.listarModelos.executar();
  }

  @Post()
  @Papeis(Papel.SUPER_ADMIN)
  async criar(@Body() dto: CriarModeloQuadroTarefasDto): Promise<ModeloQuadroComColunas> {
    return this.criarModelo.executar(
      dto.nome,
      dto.colunas.map((coluna) => ({ nome: coluna.nome, ehFinal: coluna.ehFinal ?? false })),
    );
  }

  @Patch(':id')
  @Papeis(Papel.SUPER_ADMIN)
  async atualizar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: AtualizarModeloQuadroTarefasDto): Promise<{ ok: true }> {
    await this.atualizarModelo.executar(
      id,
      dto.nome,
      dto.colunas.map((coluna) => ({ nome: coluna.nome, ehFinal: coluna.ehFinal ?? false })),
    );
    return { ok: true };
  }

  @Delete(':id')
  @Papeis(Papel.SUPER_ADMIN)
  async excluir(@Param('id', ParseUUIDPipe) id: string): Promise<{ ok: true }> {
    await this.excluirModelo.executar(id);
    return { ok: true };
  }
}
