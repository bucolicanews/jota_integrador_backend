import { Inject, Injectable } from '@nestjs/common';
import { ConfiguracaoAgenteEmpresa } from '../../dominio/configuracao-agente-comprovantes';
import { CONFIGURACAO_AGENTE_EMPRESA_REPOSITORIO, ConfiguracaoAgenteEmpresaRepositorioPort, DadosSalvarConfiguracaoEmpresa } from '../portas/configuracao-agente-empresa-repositorio.port';

@Injectable()
export class SalvarConfiguracaoAgenteEmpresaUseCase {
  constructor(@Inject(CONFIGURACAO_AGENTE_EMPRESA_REPOSITORIO) private readonly repositorio: ConfiguracaoAgenteEmpresaRepositorioPort) {}

  executar(dados: DadosSalvarConfiguracaoEmpresa): Promise<ConfiguracaoAgenteEmpresa> {
    return this.repositorio.salvar(dados);
  }
}
