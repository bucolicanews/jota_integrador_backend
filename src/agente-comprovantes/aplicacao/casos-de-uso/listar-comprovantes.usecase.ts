import { Inject, Injectable } from '@nestjs/common';
import { ComprovanteRecebido } from '../../dominio/comprovante-recebido';
import { COMPROVANTES_REPOSITORIO, ComprovantesRepositorioPort } from '../portas/comprovantes-repositorio.port';

/** Todos os status de uma empresa numa chamada só -- abas (Pendentes/Importadas/Rejeitadas) e busca ficam no frontend. */
@Injectable()
export class ListarComprovantesUseCase {
  constructor(@Inject(COMPROVANTES_REPOSITORIO) private readonly comprovantes: ComprovantesRepositorioPort) {}

  executar(empresaId: string): Promise<ComprovanteRecebido[]> {
    return this.comprovantes.listarPorEmpresa(empresaId);
  }
}
