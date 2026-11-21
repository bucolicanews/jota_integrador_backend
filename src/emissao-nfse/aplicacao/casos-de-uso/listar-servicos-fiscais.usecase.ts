import { Inject, Injectable } from '@nestjs/common';
import { EmpresaServicoFiscal } from '../../dominio/empresa-servico-fiscal';
import {
  EMPRESA_SERVICOS_FISCAIS_REPOSITORIO,
  EmpresaServicosFiscaisRepositorioPort,
} from '../portas/empresa-servicos-fiscais-repositorio.port';

@Injectable()
export class ListarServicosFiscaisUseCase {
  constructor(
    @Inject(EMPRESA_SERVICOS_FISCAIS_REPOSITORIO)
    private readonly repositorio: EmpresaServicosFiscaisRepositorioPort,
  ) {}

  async executar(empresaId: string): Promise<EmpresaServicoFiscal[]> {
    return this.repositorio.listarPorEmpresa(empresaId);
  }
}
