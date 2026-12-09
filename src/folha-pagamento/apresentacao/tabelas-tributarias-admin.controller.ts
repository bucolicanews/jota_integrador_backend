import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { ExigirPermissao } from '../../auth/apresentacao/decorators/exigir-permissao.decorator';
import { Papeis } from '../../auth/apresentacao/decorators/papeis.decorator';
import { PapeisGuard } from '../../auth/apresentacao/guards/papeis.guard';
import { PermissoesGuard } from '../../auth/apresentacao/guards/permissoes.guard';
import { SupabaseAuthGuard } from '../../auth/apresentacao/guards/supabase-auth.guard';
import { Papel } from '../../auth/dominio/papel';
import { CriarTabelaTributariaAdminUseCase } from '../aplicacao/casos-de-uso/criar-tabela-tributaria-admin.usecase';
import { EncerrarVigenciaTabelaTributariaAdminUseCase } from '../aplicacao/casos-de-uso/encerrar-vigencia-tabela-tributaria-admin.usecase';
import { ListarTabelasTributariasAdminUseCase } from '../aplicacao/casos-de-uso/listar-tabelas-tributarias-admin.usecase';
import { TabelaTributariaAdmin } from '../aplicacao/portas/tabelas-tributarias-admin-repositorio.port';
import { TipoTabelaTributaria } from '../aplicacao/portas/tabelas-tributarias-repositorio.port';
import { CriarTabelaTributariaAdminDto } from './dto/criar-tabela-tributaria-admin.dto';
import { EncerrarVigenciaTabelaTributariaDto } from './dto/encerrar-vigencia-tabela-tributaria.dto';

/** Tabelas tributárias GLOBAIS (empresa_id null) -- mesmo padrão de ConfiguracaoPlataformaController: gate por papel de plataforma, sem checagem de posse de empresa (não há empresa aqui). Override por empresa fica nas rotas gêmeas em FolhaPagamentoController. */
@Controller('configuracoes-plataforma/tabelas-tributarias')
@UseGuards(SupabaseAuthGuard, PapeisGuard, PermissoesGuard)
@Papeis(Papel.SUPER_ADMIN, Papel.ADMIN_FINANCEIRO)
export class TabelasTributariasAdminController {
  constructor(
    private readonly listar: ListarTabelasTributariasAdminUseCase,
    private readonly criar: CriarTabelaTributariaAdminUseCase,
    private readonly encerrarVigencia: EncerrarVigenciaTabelaTributariaAdminUseCase,
  ) {}

  @Get()
  @ExigirPermissao('configuracoes:visualizar')
  async listarRota(@Query('tipo') tipo?: TipoTabelaTributaria): Promise<TabelaTributariaAdmin[]> {
    return this.listar.executar(null, tipo);
  }

  @Post()
  async criarRota(@Body() dto: CriarTabelaTributariaAdminDto): Promise<TabelaTributariaAdmin> {
    return this.criar.executar({
      empresaId: null,
      tipo: dto.tipo,
      vigenciaInicio: dto.vigenciaInicio,
      descricao: dto.descricao ?? null,
      parametros: dto.parametros ?? {},
      faixas: (dto.faixas ?? []).map((f) => ({ ordem: f.ordem, valorDe: f.valorDe, valorAte: f.valorAte ?? null, aliquotaPercentual: f.aliquotaPercentual, parcelaDeduzir: f.parcelaDeduzir ?? 0 })),
    });
  }

  @Post(':id/encerrar-vigencia')
  async encerrarVigenciaRota(@Param('id', ParseUUIDPipe) id: string, @Body() dto: EncerrarVigenciaTabelaTributariaDto): Promise<{ ok: true }> {
    await this.encerrarVigencia.executar(id, dto.vigenciaFim);
    return { ok: true };
  }
}
