import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { COLUNAS_PADRAO } from '../../dominio/quadro-tarefas';
import { QUADROS_TAREFAS_REPOSITORIO, QuadroComColunas, QuadrosTarefasRepositorioPort } from '../portas/quadros-tarefas-repositorio.port';
import { ObterModeloQuadroTarefasUseCase } from './obter-modelo-quadro-tarefas.usecase';

@Injectable()
export class CriarQuadroUseCase {
  constructor(
    @Inject(QUADROS_TAREFAS_REPOSITORIO) private readonly repositorio: QuadrosTarefasRepositorioPort,
    private readonly obterModelo: ObterModeloQuadroTarefasUseCase,
  ) {}

  /** `modeloId` troca o seed fixo COLUNAS_PADRAO pelas colunas do modelo global escolhido (ver ModelosQuadroTarefasController). */
  async executar(empresaId: string, nome: string, modeloId: string | null = null): Promise<QuadroComColunas> {
    const colunasSeed = modeloId ? await this.resolverColunasDoModelo(modeloId) : COLUNAS_PADRAO;

    const quadro = await this.repositorio.criar(empresaId, nome);
    for (let ordem = 0; ordem < colunasSeed.length; ordem++) {
      await this.repositorio.criarColuna({ quadroId: quadro.id, nome: colunasSeed[ordem].nome, ordem, ehFinal: colunasSeed[ordem].ehFinal });
    }
    return (await this.repositorio.obterPorId(quadro.id))!;
  }

  private async resolverColunasDoModelo(modeloId: string): Promise<Array<{ nome: string; ehFinal: boolean }>> {
    const modelo = await this.obterModelo.executar(modeloId);
    if (!modelo) throw new NotFoundException('Modelo de quadro não encontrado');
    return modelo.colunas.map((coluna) => ({ nome: coluna.nome, ehFinal: coluna.ehFinal }));
  }
}
