import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { DadosAtualizarRubricaFolha, RUBRICAS_FOLHA_REPOSITORIO, RubricasFolhaRepositorioPort } from '../portas/rubricas-folha-repositorio.port';

@Injectable()
export class AtualizarRubricaFolhaUseCase {
  constructor(@Inject(RUBRICAS_FOLHA_REPOSITORIO) private readonly repositorio: RubricasFolhaRepositorioPort) {}

  async executar(id: string, empresaId: string, dados: DadosAtualizarRubricaFolha): Promise<void> {
    const rubrica = await this.repositorio.buscarPorId(id, empresaId);
    if (!rubrica) throw new NotFoundException('Rubrica não encontrada');

    const contaDespesaId = dados.contaDespesaId !== undefined ? dados.contaDespesaId : rubrica.contaDespesaId;
    const contaPassivoId = dados.contaPassivoId !== undefined ? dados.contaPassivoId : rubrica.contaPassivoId;
    if ((contaDespesaId === null) !== (contaPassivoId === null)) {
      throw new BadRequestException('Conta de despesa e conta de passivo devem ser preenchidas juntas, ou nenhuma das duas');
    }

    if (rubrica.tipo === 'desconto') {
      const incideAlgumaCoisa = [dados.incideInss, dados.incideIrrf, dados.incideFgts, dados.incideFerias, dados.incideDecimoTerceiro].some((v) => v === true);
      if (incideAlgumaCoisa) throw new BadRequestException('Desconto não pode marcar incidência -- incidência só se aplica a provento');
    }

    return this.repositorio.atualizar(id, dados);
  }
}
