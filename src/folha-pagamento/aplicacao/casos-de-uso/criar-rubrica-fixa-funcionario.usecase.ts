import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  DadosNovaRubricaFixaFuncionario,
  FUNCIONARIO_RUBRICAS_FIXAS_REPOSITORIO,
  FuncionarioRubricaFixa,
  FuncionarioRubricasFixasRepositorioPort,
} from '../portas/funcionario-rubricas-fixas-repositorio.port';
import { FUNCIONARIOS_REPOSITORIO, FuncionariosRepositorioPort } from '../portas/funcionarios-repositorio.port';
import { RUBRICAS_FOLHA_REPOSITORIO, RubricasFolhaRepositorioPort } from '../portas/rubricas-folha-repositorio.port';

@Injectable()
export class CriarRubricaFixaFuncionarioUseCase {
  constructor(
    @Inject(FUNCIONARIO_RUBRICAS_FIXAS_REPOSITORIO) private readonly repositorio: FuncionarioRubricasFixasRepositorioPort,
    @Inject(FUNCIONARIOS_REPOSITORIO) private readonly funcionariosRepo: FuncionariosRepositorioPort,
    @Inject(RUBRICAS_FOLHA_REPOSITORIO) private readonly rubricasRepo: RubricasFolhaRepositorioPort,
  ) {}

  async executar(empresaId: string, dados: DadosNovaRubricaFixaFuncionario): Promise<FuncionarioRubricaFixa> {
    if ((dados.valor === null) === (dados.percentual === null)) {
      throw new BadRequestException('Informe valor fixo OU percentual, nunca os dois nem nenhum');
    }

    const funcionario = await this.funcionariosRepo.buscarPorId(dados.funcionarioId, empresaId);
    if (!funcionario) throw new NotFoundException('Funcionário não encontrado');

    const rubrica = await this.rubricasRepo.buscarPorId(dados.rubricaId, empresaId);
    if (!rubrica) throw new NotFoundException('Rubrica não encontrada nesta empresa');
    if (!rubrica.ativo) throw new BadRequestException(`Rubrica "${rubrica.nome}" está inativa`);

    return this.repositorio.criar(dados);
  }
}
