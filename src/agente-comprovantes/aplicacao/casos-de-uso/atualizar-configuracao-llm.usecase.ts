import { Inject, Injectable } from '@nestjs/common';
import { CofreCriptografiaService } from '../../../common/cofre/cofre-criptografia.service';
import { ConfiguracaoLlmEmpresa, ProvedorLlm } from '../../dominio/configuracao-agente-comprovantes';
import { CONFIGURACOES_LLM_REPOSITORIO, ConfiguracoesLlmRepositorioPort } from '../portas/configuracoes-llm-repositorio.port';

export interface DadosAtualizarConfiguracaoLlmEntrada {
  id: string;
  empresaId: string;
  provedorLlm?: ProvedorLlm;
  modelo?: string | null;
  /** Undefined = não mexe na chave já cadastrada. */
  chaveApi?: string;
  ativo?: boolean;
  atualizadoPor: string;
}

@Injectable()
export class AtualizarConfiguracaoLlmUseCase {
  constructor(
    @Inject(CONFIGURACOES_LLM_REPOSITORIO) private readonly repositorio: ConfiguracoesLlmRepositorioPort,
    private readonly cofre: CofreCriptografiaService,
  ) {}

  executar(dados: DadosAtualizarConfiguracaoLlmEntrada): Promise<ConfiguracaoLlmEmpresa> {
    return this.repositorio.atualizar(dados.id, dados.empresaId, {
      provedorLlm: dados.provedorLlm,
      modelo: dados.modelo,
      chaveApiCifrada: dados.chaveApi ? this.cofre.cifrar(Buffer.from(dados.chaveApi, 'utf-8')) : undefined,
      ativo: dados.ativo,
      atualizadoPor: dados.atualizadoPor,
    });
  }
}
