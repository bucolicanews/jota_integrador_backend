import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { renderizarTags } from '../../../common/tags/renderizar-tags';
import { CLIENTES_REPOSITORIO, ClientesRepositorioPort } from '../../../clientes/aplicacao/portas/clientes-repositorio.port';
import { CONTADORES_REPOSITORIO, ContadoresRepositorioPort } from '../../../contadores/aplicacao/portas/contadores-repositorio.port';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { resolverDadosEmpresaParaTags, resolverTagsAutomaticas, resolverTagsDeBlocos } from '../../dominio/contrato';
import { CONTRATOS_REPOSITORIO, ContratosRepositorioPort } from '../portas/contratos-repositorio.port';
import { ObterValorPlanoAtivoService } from './obter-valor-plano-ativo.service';

export interface DadosPreVisualizarContrato {
  empresaId: string;
  modeloId: string;
  clienteId: string;
  valoresTagsManuais: Record<string, string>;
  valorTotal: number | null;
  quantidadeParcelas: number | null;
  modo?: 'unico' | 'parcelar' | 'repetir' | null;
  primeiroVencimento?: string | null;
  incluirValorPlano?: boolean;
}

export interface ResultadoPreVisualizarContrato {
  conteudoRenderizado: string;
  valoresTags: Record<string, string>;
}

/** Não persiste nada -- só resolve tags e renderiza, pra tela mostrar o preview ao vivo antes de confirmar a criação. */
@Injectable()
export class PreVisualizarContratoUseCase {
  constructor(
    @Inject(CONTRATOS_REPOSITORIO) private readonly repositorio: ContratosRepositorioPort,
    @Inject(CLIENTES_REPOSITORIO) private readonly clientes: ClientesRepositorioPort,
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresas: EmpresasRepositorioPort,
    @Inject(CONTADORES_REPOSITORIO) private readonly contadores: ContadoresRepositorioPort,
    private readonly obterValorPlanoAtivo: ObterValorPlanoAtivoService,
  ) {}

  async executar(dados: DadosPreVisualizarContrato): Promise<ResultadoPreVisualizarContrato> {
    const modelo = await this.repositorio.obterModeloPorId(dados.modeloId);
    if (!modelo || modelo.empresaId !== dados.empresaId) {
      throw new NotFoundException('Modelo de contrato não encontrado');
    }

    const cliente = await this.clientes.obterPorId(dados.clienteId);
    if (!cliente || cliente.empresaId !== dados.empresaId) {
      throw new NotFoundException('Cliente não encontrado');
    }

    const empresa = await this.empresas.buscarPorId(dados.empresaId);
    if (!empresa) {
      throw new NotFoundException('Empresa não encontrada');
    }

    // Mesmo cálculo de CriarContratoUseCase -- preview nunca pode mostrar um valor
    // diferente do que vai ser gravado de verdade ao confirmar.
    const valorPlanoIncluido =
      dados.incluirValorPlano && cliente.empresaVinculadaId ? await this.obterValorPlanoAtivo.executar(cliente.empresaVinculadaId) : 0;
    const valorTotalEfetivo = dados.valorTotal != null || valorPlanoIncluido > 0 ? (dados.valorTotal ?? 0) + valorPlanoIncluido : null;

    const contadorEmissor = empresa.tipo === 'interna_contador' ? await this.contadores.buscarPorId(empresa.contadorId) : null;

    const tagsAutomaticas = resolverTagsAutomaticas(
      cliente,
      resolverDadosEmpresaParaTags(empresa, contadorEmissor),
      { valorTotal: valorTotalEfetivo, quantidadeParcelas: dados.quantidadeParcelas, modo: dados.modo ?? null, primeiroVencimento: dados.primeiroVencimento ?? null },
    );
    const tagsBlocos = resolverTagsDeBlocos(await this.repositorio.listarBlocosPorEmpresa(dados.empresaId));

    // Tag automática sempre vence uma manual de mesmo nome -- ver comentário em resolverTagsAutomaticas.
    const valoresTags = { ...dados.valoresTagsManuais, ...tagsAutomaticas, ...tagsBlocos };

    return {
      conteudoRenderizado: renderizarTags(modelo.conteudoTemplate, valoresTags),
      valoresTags,
    };
  }
}
