import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { PLANO_CONTAS_REPOSITORIO, PlanoContasRepositorioPort } from '../../../plano-de-contas/aplicacao/portas/plano-contas-repositorio.port';
import { COMPROVANTES_REPOSITORIO, ComprovantesRepositorioPort } from '../portas/comprovantes-repositorio.port';
import { SalvarMapeamentoCategoriaUseCase } from './salvar-mapeamento-categoria.usecase';

export interface DadosReclassificarComprovante {
  comprovanteId: string;
  empresaId: string;
  contaDebitoId: string;
  usuarioId: string;
  /** Além de corrigir ESTE comprovante, grava o mapeamento categoria->conta pra próxima vez não cair sem match de novo. */
  salvarMapeamento?: boolean;
}

@Injectable()
export class ReclassificarComprovanteUseCase {
  constructor(
    @Inject(COMPROVANTES_REPOSITORIO) private readonly comprovantes: ComprovantesRepositorioPort,
    @Inject(PLANO_CONTAS_REPOSITORIO) private readonly planoContas: PlanoContasRepositorioPort,
    private readonly salvarMapeamento: SalvarMapeamentoCategoriaUseCase,
  ) {}

  async executar(dados: DadosReclassificarComprovante): Promise<void> {
    const comprovante = await this.comprovantes.obterPorId(dados.comprovanteId);
    if (!comprovante || comprovante.empresaId !== dados.empresaId) throw new NotFoundException('Comprovante não encontrado');
    if (comprovante.status !== 'aguardando_confirmacao') {
      throw new BadRequestException(`Comprovante está em status "${comprovante.status}" -- só dá pra reclassificar quando aguardando_confirmacao`);
    }

    const conta = await this.planoContas.buscarPorId(dados.contaDebitoId);
    if (!conta || conta.empresaId !== dados.empresaId) throw new NotFoundException('Conta não encontrada');

    const categoria = comprovante.categoriaSugerida ?? 'despesas_a_classificar';
    await this.comprovantes.reclassificar(dados.comprovanteId, dados.contaDebitoId, categoria);

    if (dados.salvarMapeamento) {
      await this.salvarMapeamento.executar({ empresaId: dados.empresaId, categoria, contaId: dados.contaDebitoId, palavrasChave: [], criadoPor: dados.usuarioId });
    }
  }
}
