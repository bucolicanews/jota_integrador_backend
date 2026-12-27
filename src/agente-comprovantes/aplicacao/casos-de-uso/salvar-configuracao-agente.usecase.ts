import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { CofreCriptografiaService } from '../../../common/cofre/cofre-criptografia.service';
import { ConfiguracaoAgenteComprovantes, PROVEDORES_LLM, ProvedorLlm } from '../../dominio/configuracao-agente-comprovantes';
import { CONFIGURACAO_AGENTE_COMPROVANTES_REPOSITORIO, ConfiguracaoAgenteComprovantesRepositorioPort } from '../portas/configuracao-agente-comprovantes-repositorio.port';

export interface DadosSalvarConfiguracaoAgente {
  empresaId: string;
  provedorLlm: ProvedorLlm;
  /** Undefined = não mexe na chave já cadastrada (campo não veio dirty do formulário); string vazia nunca é aceita como "apagar". */
  chaveApi?: string;
  contaCaixaBancoPadraoId: string | null;
  ativo: boolean;
  atualizadoPor: string;
}

@Injectable()
export class SalvarConfiguracaoAgenteUseCase {
  constructor(
    @Inject(CONFIGURACAO_AGENTE_COMPROVANTES_REPOSITORIO) private readonly repositorio: ConfiguracaoAgenteComprovantesRepositorioPort,
    private readonly cofre: CofreCriptografiaService,
  ) {}

  async executar(dados: DadosSalvarConfiguracaoAgente): Promise<ConfiguracaoAgenteComprovantes> {
    if (!PROVEDORES_LLM.includes(dados.provedorLlm)) {
      throw new BadRequestException(`Provedor de LLM inválido -- use um de: ${PROVEDORES_LLM.join(', ')}`);
    }

    let chaveApiCifrada: string;
    if (dados.chaveApi) {
      chaveApiCifrada = this.cofre.cifrar(Buffer.from(dados.chaveApi, 'utf-8'));
    } else {
      const existente = await this.repositorio.obterPorEmpresa(dados.empresaId);
      if (!existente) throw new BadRequestException('Informe a chave de API na primeira configuração');
      chaveApiCifrada = existente.chaveApiCifrada;
    }

    return this.repositorio.salvar({
      empresaId: dados.empresaId,
      provedorLlm: dados.provedorLlm,
      chaveApiCifrada,
      contaCaixaBancoPadraoId: dados.contaCaixaBancoPadraoId,
      ativo: dados.ativo,
      atualizadoPor: dados.atualizadoPor,
    });
  }
}
