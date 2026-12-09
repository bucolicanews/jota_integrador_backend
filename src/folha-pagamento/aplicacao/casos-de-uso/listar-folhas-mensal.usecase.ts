import { Inject, Injectable } from '@nestjs/common';
import { FOLHA_PAGAMENTO_REPOSITORIO, FolhaPagamento, FolhaPagamentoRepositorioPort } from '../portas/folha-pagamento-repositorio.port';

@Injectable()
export class ListarFolhasMensalUseCase {
  constructor(@Inject(FOLHA_PAGAMENTO_REPOSITORIO) private readonly repositorio: FolhaPagamentoRepositorioPort) {}

  async executar(empresaId: string, competencia: string): Promise<FolhaPagamento[]> {
    return this.repositorio.listarPorEmpresaCompetencia(empresaId, `${competencia}-01`);
  }
}
