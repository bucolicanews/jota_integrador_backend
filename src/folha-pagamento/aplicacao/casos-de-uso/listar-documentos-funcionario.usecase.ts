import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  DocumentoFuncionario,
  FUNCIONARIO_DOCUMENTOS_REPOSITORIO,
  FuncionarioDocumentosRepositorioPort,
} from '../portas/funcionario-documentos-repositorio.port';
import { FUNCIONARIOS_REPOSITORIO, FuncionariosRepositorioPort } from '../portas/funcionarios-repositorio.port';

@Injectable()
export class ListarDocumentosFuncionarioUseCase {
  constructor(
    @Inject(FUNCIONARIO_DOCUMENTOS_REPOSITORIO) private readonly repositorio: FuncionarioDocumentosRepositorioPort,
    @Inject(FUNCIONARIOS_REPOSITORIO) private readonly funcionariosRepo: FuncionariosRepositorioPort,
  ) {}

  async executar(funcionarioId: string, empresaId: string): Promise<DocumentoFuncionario[]> {
    const funcionario = await this.funcionariosRepo.buscarPorId(funcionarioId, empresaId);
    if (!funcionario) throw new NotFoundException('Funcionário não encontrado');

    return this.repositorio.listarPorFuncionario(funcionarioId);
  }
}
