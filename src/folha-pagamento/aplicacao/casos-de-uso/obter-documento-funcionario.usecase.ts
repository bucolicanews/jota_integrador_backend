import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { CofreCriptografiaService } from '../../../common/cofre/cofre-criptografia.service';
import { R2Service } from '../../../common/r2/r2.service';
import {
  FUNCIONARIO_DOCUMENTOS_REPOSITORIO,
  FuncionarioDocumentosRepositorioPort,
} from '../portas/funcionario-documentos-repositorio.port';
import { FUNCIONARIOS_REPOSITORIO, FuncionariosRepositorioPort } from '../portas/funcionarios-repositorio.port';

export interface ConteudoDocumentoFuncionario {
  nomeArquivo: string;
  conteudo: Buffer;
}

@Injectable()
export class ObterDocumentoFuncionarioUseCase {
  constructor(
    @Inject(FUNCIONARIO_DOCUMENTOS_REPOSITORIO) private readonly repositorio: FuncionarioDocumentosRepositorioPort,
    @Inject(FUNCIONARIOS_REPOSITORIO) private readonly funcionariosRepo: FuncionariosRepositorioPort,
    private readonly r2: R2Service,
    private readonly cofre: CofreCriptografiaService,
  ) {}

  async executar(documentoId: string, funcionarioId: string, empresaId: string): Promise<ConteudoDocumentoFuncionario> {
    const funcionario = await this.funcionariosRepo.buscarPorId(funcionarioId, empresaId);
    if (!funcionario) throw new NotFoundException('Funcionário não encontrado');

    const documento = await this.repositorio.buscarPorId(documentoId, funcionarioId);
    if (!documento || !documento.ativo) throw new NotFoundException('Documento não encontrado');

    // Objeto no R2 guarda os bytes UTF-8 do envelope base64 produzido por `cifrar()` --
    // reconstrói a string antes de decifrar, nunca trata o buffer bruto como ciphertext.
    const bytesCifrados = await this.r2.baixarArquivo(documento.r2Key);
    const conteudo = this.cofre.decifrar(bytesCifrados.toString('utf-8'));

    return { nomeArquivo: documento.nomeArquivo, conteudo };
  }
}
