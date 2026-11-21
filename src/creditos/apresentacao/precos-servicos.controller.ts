import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { Papeis } from '../../auth/apresentacao/decorators/papeis.decorator';
import { UsuarioAtual } from '../../auth/apresentacao/decorators/usuario-atual.decorator';
import { PapeisGuard } from '../../auth/apresentacao/guards/papeis.guard';
import { SupabaseAuthGuard } from '../../auth/apresentacao/guards/supabase-auth.guard';
import { UsuarioAutenticado } from '../../auth/apresentacao/tipos/requisicao-autenticada';
import { Papel } from '../../auth/dominio/papel';
import { DefinirPrecoServicoUseCase } from '../aplicacao/casos-de-uso/definir-preco-servico.usecase';
import { ObterPrecoServicoUseCase } from '../aplicacao/casos-de-uso/obter-preco-servico.usecase';
import { DefinirPrecoServicoDto } from './dto/definir-preco-servico.dto';

/**
 * Config GLOBAL da plataforma (não por empresa/contador) -- preço em créditos de serviços
 * que não têm custo fixo no catálogo CUSTO_POR_OPERACAO (src/creditos/dominio/credito.ts),
 * hoje só EMISSAO_NFSE (decisão do usuário: admin configura o preço da nota emitida,
 * 0 créditos = grátis). Leitura liberada pra qualquer autenticado (precisa saber o preço
 * antes de confirmar a emissão); escrita exclusiva de SUPER_ADMIN/ADMIN_FINANCEIRO, mesmo
 * padrão de exclusividade de CreditosController pro ajuste manual de saldo.
 */
@Controller('precos-servicos')
@UseGuards(SupabaseAuthGuard, PapeisGuard)
export class PrecosServicosController {
  constructor(
    private readonly obterPrecoServico: ObterPrecoServicoUseCase,
    private readonly definirPrecoServico: DefinirPrecoServicoUseCase,
  ) {}

  @Get(':servicoCodigo')
  async obterRota(@Param('servicoCodigo') servicoCodigo: string): Promise<{ servicoCodigo: string; quantidadeCreditos: number }> {
    const quantidadeCreditos = await this.obterPrecoServico.executar(servicoCodigo);
    return { servicoCodigo, quantidadeCreditos };
  }

  @Post(':servicoCodigo')
  @Papeis(Papel.SUPER_ADMIN, Papel.ADMIN_FINANCEIRO)
  async definirRota(
    @Param('servicoCodigo') servicoCodigo: string,
    @Body() dto: DefinirPrecoServicoDto,
    @UsuarioAtual() usuarioAtual: UsuarioAutenticado,
  ) {
    return this.definirPrecoServico.executar(servicoCodigo, dto.quantidadeCreditos, usuarioAtual.id);
  }
}
