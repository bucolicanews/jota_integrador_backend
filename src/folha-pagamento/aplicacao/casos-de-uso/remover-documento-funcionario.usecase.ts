import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  FUNCIONARIO_DOCUMENTOS_REPOSITORIO,
  FuncionarioDocumentosRepositorioPort,
} from '../portas/funcionario-documentos-repositorio.port';
import { FUNCIONARIOS_REPOSITORIO, FuncionariosRepositorioPort } from '../portas/funcionarios-repositorio.port';

@Injectable()
export class RemoverDocumentoFuncionarioUseCase {
  constructor(
    @Inject(FUNCIONARIO_DOCUMENTOS_REPOSITORIO) private readonly repositorio: FuncionarioDocumentosRepositorioPort,
    @Inject(FUNCIONARIOS_REPOSITORIO) private readonly funcionariosRepo: FuncionariosRepositorioPort,
  ) {}

  async executar(documentoId: string, funcionarioId: string, empresaId: string): Promise<void> {
    const funcionario = await this.funcionariosRepo.buscarPorId(funcionarioId, empresaId);
    if (!funcionario) throw new NotFoundException('Funcionário não encontrado');

    const documento = await this.repositorio.buscarPorId(documentoId, funcionarioId);
    if (!documento) throw new NotFoundException('Documento não encontrado');

    return this.repositorio.marcarAtivo(documentoId, false);
  }
}
