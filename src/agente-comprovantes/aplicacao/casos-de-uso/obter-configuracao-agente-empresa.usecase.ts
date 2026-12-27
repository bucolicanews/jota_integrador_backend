import { Inject, Injectable } from '@nestjs/common';
import { ConfiguracaoAgenteEmpresa } from '../../dominio/configuracao-agente-comprovantes';
import { CONFIGURACAO_AGENTE_EMPRESA_REPOSITORIO, ConfiguracaoAgenteEmpresaRepositorioPort } from '../portas/configuracao-agente-empresa-repositorio.port';

@Injectable()
export class ObterConfiguracaoAgenteEmpresaUseCase {
  constructor(@Inject(CONFIGURACAO_AGENTE_EMPRESA_REPOSITORIO) private readonly repositorio: ConfiguracaoAgenteEmpresaRepositorioPort) {}

  executar(empresaId: string): Promise<ConfiguracaoAgenteEmpresa | null> {
    return this.repositorio.obterPorEmpresa(empresaId);
  }
}
