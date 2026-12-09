import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { CofreCriptografiaService } from '../../../common/cofre/cofre-criptografia.service';
import { R2Service } from '../../../common/r2/r2.service';
import {
  DocumentoFuncionario,
  FUNCIONARIO_DOCUMENTOS_REPOSITORIO,
  FuncionarioDocumentosRepositorioPort,
  TipoDocumentoFuncionario,
} from '../portas/funcionario-documentos-repositorio.port';
import { FUNCIONARIOS_REPOSITORIO, FuncionariosRepositorioPort } from '../portas/funcionarios-repositorio.port';

export interface DadosAnexarDocumentoFuncionario {
  funcionarioId: string;
  empresaId: string;
  tipo: TipoDocumentoFuncionario;
  nomeOriginal: string;
  conteudo: Buffer;
  criadoPor: string;
}

@Injectable()
export class AnexarDocumentoFuncionarioUseCase {
  constructor(
    @Inject(FUNCIONARIO_DOCUMENTOS_REPOSITORIO) private readonly repositorio: FuncionarioDocumentosRepositorioPort,
    @Inject(FUNCIONARIOS_REPOSITORIO) private readonly funcionariosRepo: FuncionariosRepositorioPort,
    private readonly r2: R2Service,
    private readonly cofre: CofreCriptografiaService,
  ) {}

  async executar(dados: DadosAnexarDocumentoFuncionario): Promise<DocumentoFuncionario> {
    const funcionario = await this.funcionariosRepo.buscarPorId(dados.funcionarioId, dados.empresaId);
    if (!funcionario) throw new NotFoundException('Funcionário não encontrado');

    const r2Key = `funcionarios/${dados.empresaId}/${dados.funcionarioId}/${randomUUID()}-${dados.nomeOriginal}`;
    const cifrado = Buffer.from(this.cofre.cifrar(dados.conteudo), 'utf-8');
    await this.r2.enviarArquivo(r2Key, cifrado);

    return this.repositorio.criar({
      funcionarioId: dados.funcionarioId,
      tipo: dados.tipo,
      nomeArquivo: dados.nomeOriginal,
      r2Key,
      tamanhoBytes: dados.conteudo.length,
      criadoPor: dados.criadoPor,
    });
  }
}
