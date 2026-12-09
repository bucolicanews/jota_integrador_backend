import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { DadosNovaRubricaFolha, RUBRICAS_FOLHA_REPOSITORIO, RubricaFolha, RubricasFolhaRepositorioPort } from '../portas/rubricas-folha-repositorio.port';

@Injectable()
export class CriarRubricaFolhaUseCase {
  constructor(@Inject(RUBRICAS_FOLHA_REPOSITORIO) private readonly repositorio: RubricasFolhaRepositorioPort) {}

  async executar(dados: DadosNovaRubricaFolha): Promise<RubricaFolha> {
    if ((dados.contaDespesaId === null) !== (dados.contaPassivoId === null)) {
      throw new BadRequestException('Conta de despesa e conta de passivo devem ser preenchidas juntas, ou nenhuma das duas');
    }
    if (dados.tipo === 'desconto' && (dados.incideInss || dados.incideIrrf || dados.incideFgts || dados.incideFerias || dados.incideDecimoTerceiro)) {
      throw new BadRequestException('Desconto não pode marcar incidência -- incidência só se aplica a provento');
    }
    return this.repositorio.criar(dados);
  }
}
