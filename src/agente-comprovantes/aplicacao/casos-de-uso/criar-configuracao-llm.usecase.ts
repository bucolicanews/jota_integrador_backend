import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { CofreCriptografiaService } from '../../../common/cofre/cofre-criptografia.service';
import { ConfiguracaoLlmEmpresa, PROVEDORES_LLM, ProvedorLlm } from '../../dominio/configuracao-agente-comprovantes';
import { CONFIGURACOES_LLM_REPOSITORIO, ConfiguracoesLlmRepositorioPort } from '../portas/configuracoes-llm-repositorio.port';

export interface DadosCriarConfiguracaoLlmEntrada {
  empresaId: string;
  provedorLlm: ProvedorLlm;
  modelo: string | null;
  chaveApi: string;
  atualizadoPor: string;
}

@Injectable()
export class CriarConfiguracaoLlmUseCase {
  constructor(
    @Inject(CONFIGURACOES_LLM_REPOSITORIO) private readonly repositorio: ConfiguracoesLlmRepositorioPort,
    private readonly cofre: CofreCriptografiaService,
  ) {}

  executar(dados: DadosCriarConfiguracaoLlmEntrada): Promise<ConfiguracaoLlmEmpresa> {
    if (!PROVEDORES_LLM.includes(dados.provedorLlm)) {
      throw new BadRequestException(`Provedor de LLM inválido -- use um de: ${PROVEDORES_LLM.join(', ')}`);
    }
    if (!dados.chaveApi) {
      throw new BadRequestException('Chave de API é obrigatória');
    }

    return this.repositorio.criar({
      empresaId: dados.empresaId,
      provedorLlm: dados.provedorLlm,
      modelo: dados.modelo,
      chaveApiCifrada: this.cofre.cifrar(Buffer.from(dados.chaveApi, 'utf-8')),
      atualizadoPor: dados.atualizadoPor,
    });
  }
}
