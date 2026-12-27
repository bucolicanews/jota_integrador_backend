import { Inject, Injectable } from '@nestjs/common';
import { DadosSalvarMapeamento, MAPEAMENTOS_CATEGORIA_CONTA_REPOSITORIO, MapeamentoCategoriaConta, MapeamentosCategoriaContaRepositorioPort } from '../portas/mapeamentos-categoria-conta-repositorio.port';

@Injectable()
export class SalvarMapeamentoCategoriaUseCase {
  constructor(@Inject(MAPEAMENTOS_CATEGORIA_CONTA_REPOSITORIO) private readonly repositorio: MapeamentosCategoriaContaRepositorioPort) {}

  executar(dados: DadosSalvarMapeamento): Promise<MapeamentoCategoriaConta> {
    return this.repositorio.salvar(dados);
  }
}
