import { Inject, Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { CofreCriptografiaService } from '../../common/cofre/cofre-criptografia.service';
import { CREDITOS_REPOSITORIO, CreditosRepositorioPort, SaldoInsuficienteError } from '../../creditos/aplicacao/portas/creditos-repositorio.port';
import { EstornarCreditosUseCase } from '../../creditos/aplicacao/casos-de-uso/estornar-creditos.usecase';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../empresas/aplicacao/portas/empresas-repositorio.port';
import { calcularCreditos, estimarTokensEntrada, MAX_TOKENS_RESPOSTA_AGENTE } from '../dominio/estimativa-custo-llm';
import { AgenteCadeiaLlmPort, ResultadoCadeiaLlm } from '../aplicacao/portas/agente-cadeia-llm.port';
import {
  AGENTE_IA_LLM_EMPRESA_REPOSITORIO,
  AgenteIaLlmEmpresaRepositorioPort,
} from '../aplicacao/portas/agente-ia-llm-empresa-repositorio.port';
import { ConfiguracaoLlmGlobal, AGENTE_IA_LLM_GLOBAIS_REPOSITORIO, AgenteIaLlmGlobaisRepositorioPort } from '../aplicacao/portas/agente-ia-llm-globais-repositorio.port';
import { ConfiguracaoLlmEmpresaAgenteIa } from '../aplicacao/portas/agente-ia-llm-empresa-repositorio.port';
import { AGENTE_IA_PRECOS_TOKENS_REPOSITORIO, AgenteIaPrecosTokensRepositorioPort } from '../aplicacao/portas/agente-ia-precos-tokens-repositorio.port';
import { AGENTE_LLM_PROVIDER_FACTORY, AgenteLlmProviderFactoryPort } from '../aplicacao/portas/agente-llm-provider-factory.port';

const TIPO_OPERACAO_TOKENS = 'AGENTE_IA_TOKENS';

@Injectable()
export class AgenteCadeiaLlmService implements AgenteCadeiaLlmPort {
  private readonly logger = new Logger(AgenteCadeiaLlmService.name);

  constructor(
    @Inject(AGENTE_IA_LLM_EMPRESA_REPOSITORIO) private readonly llmEmpresa: AgenteIaLlmEmpresaRepositorioPort,
    @Inject(AGENTE_IA_LLM_GLOBAIS_REPOSITORIO) private readonly llmGlobais: AgenteIaLlmGlobaisRepositorioPort,
    @Inject(AGENTE_IA_PRECOS_TOKENS_REPOSITORIO) private readonly precosTokens: AgenteIaPrecosTokensRepositorioPort,
    @Inject(AGENTE_LLM_PROVIDER_FACTORY) private readonly fabricaLlm: AgenteLlmProviderFactoryPort,
    @Inject(CREDITOS_REPOSITORIO) private readonly creditosRepositorio: CreditosRepositorioPort,
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    private readonly cofre: CofreCriptografiaService,
    private readonly estornarCreditos: EstornarCreditosUseCase,
  ) {}

  async executar(contadorId: string, empresaId: string, systemPrompt: string, pergunta: string): Promise<ResultadoCadeiaLlm> {
    // BYOK primeiro, sempre -- nunca toca em crédito enquanto tiver entrada própria pra tentar.
    const entradasByok = await this.llmEmpresa.listarAtivasPorEmpresa(empresaId);
    for (const entrada of entradasByok) {
      const resultado = await this.tentarEntrada(entrada.provedorLlm, entrada.chaveApiCifrada, entrada.modelo, systemPrompt, pergunta);
      if (resultado) {
        return { ...resultado, provedorLlm: entrada.provedorLlm, modeloLlm: entrada.modelo, usouChavePropria: true, creditosDebitados: 0 };
      }
    }

    // Empresa interna_plataforma nunca tem creditos_saldo provisionado (não é cliente) --
    // crédito ilimitado, mesma regra de DebitarCreditosUseCase (serpro/).
    const empresa = await this.empresasRepositorio.buscarPorId(empresaId);
    const creditoIlimitado = empresa?.tipo === 'interna_plataforma';

    const entradasGlobais = await this.llmGlobais.listarAtivas();
    for (const entrada of entradasGlobais) {
      const resultadoGlobal = await this.tentarEntradaGlobal(contadorId, empresaId, entrada, systemPrompt, pergunta, creditoIlimitado);
      if (resultadoGlobal) return resultadoGlobal;
    }

    throw new InternalServerErrorException('Nenhum provedor de LLM (próprio ou da plataforma) conseguiu responder');
  }

  /** BYOK: nunca debita crédito. Retorna null (nunca lança) se essa entrada falhar -- quem chama tenta a próxima. */
  private async tentarEntrada(
    provedor: ConfiguracaoLlmEmpresaAgenteIa['provedorLlm'],
    chaveApiCifrada: string,
    modelo: string | null,
    systemPrompt: string,
    pergunta: string,
  ): Promise<{ texto: string; tokensEntrada: number; tokensSaida: number } | null> {
    try {
      const chave = this.cofre.decifrar(chaveApiCifrada).toString('utf-8');
      const provider = this.fabricaLlm.obter(provedor, chave, modelo);
      return await provider.gerarResposta(systemPrompt, pergunta);
    } catch (erro) {
      this.logger.warn(`Entrada BYOK (${provedor}) falhou, tentando próxima: ${(erro as Error).message}`);
      return null;
    }
  }

  /**
   * Global: reserva o pior caso ANTES de chamar (nunca gasta tokens reais sem crédito
   * reservado -- docs/SEGURANCA.md §6), estorna a diferença depois pelo uso real. Se a
   * entrada falhar DEPOIS de reservar, estorna tudo e devolve null (tenta a próxima). Se
   * o saldo for insuficiente, propaga (SaldoInsuficienteError) -- nenhuma outra entrada
   * da cadeia global vai ajudar com a mesma carteira vazia.
   */
  private async tentarEntradaGlobal(
    contadorId: string,
    empresaId: string,
    entrada: ConfiguracaoLlmGlobal,
    systemPrompt: string,
    pergunta: string,
    creditoIlimitado: boolean,
  ): Promise<ResultadoCadeiaLlm | null> {
    const preco = await this.precosTokens.obterPorProvedorModelo(entrada.provedorLlm, entrada.modelo);
    if (!preco) {
      this.logger.error(`Sem preço configurado pra ${entrada.provedorLlm}/${entrada.modelo} -- pulando entrada da cadeia global (nunca debita sem preço confirmado)`);
      return null;
    }

    const tokensEntradaEstimados = estimarTokensEntrada(systemPrompt, pergunta);
    const reserva = creditoIlimitado
      ? 0
      : calcularCreditos(tokensEntradaEstimados, preco.creditosPor1kTokensEntrada) + calcularCreditos(MAX_TOKENS_RESPOSTA_AGENTE, preco.creditosPor1kTokensSaida);

    if (!creditoIlimitado && reserva > 0) {
      try {
        await this.creditosRepositorio.debitar(contadorId, empresaId, TIPO_OPERACAO_TOKENS, reserva, `Reserva execução agente (${entrada.provedorLlm}/${entrada.modelo})`);
      } catch (erro) {
        if (erro instanceof SaldoInsuficienteError) throw erro; // mesma carteira pra qualquer entrada global, não adianta tentar outra
        throw erro;
      }
    }

    try {
      const chave = this.cofre.decifrar(entrada.chaveApiCifrada).toString('utf-8');
      const provider = this.fabricaLlm.obter(entrada.provedorLlm, chave, entrada.modelo);
      const resposta = await provider.gerarResposta(systemPrompt, pergunta);

      const custoReal = creditoIlimitado
        ? 0
        : calcularCreditos(resposta.tokensEntrada, preco.creditosPor1kTokensEntrada) + calcularCreditos(resposta.tokensSaida, preco.creditosPor1kTokensSaida);

      await this.acertarReservaComCustoReal(contadorId, empresaId, reserva, custoReal, entrada);

      return {
        texto: resposta.texto,
        provedorLlm: entrada.provedorLlm,
        modeloLlm: entrada.modelo,
        tokensEntrada: resposta.tokensEntrada,
        tokensSaida: resposta.tokensSaida,
        usouChavePropria: false,
        creditosDebitados: custoReal,
      };
    } catch (erro) {
      if (!creditoIlimitado && reserva > 0) {
        await this.estornarCreditos.executar(contadorId, empresaId, reserva, `Reserva estornada: entrada ${entrada.provedorLlm}/${entrada.modelo} falhou (${(erro as Error).message})`);
      }
      this.logger.warn(`Entrada global (${entrada.provedorLlm}) falhou, tentando próxima: ${(erro as Error).message}`);
      return null;
    }
  }

  /** Reserva > custo real (caso comum): devolve a diferença. Reserva < custo real (estimativa de entrada furou): cobra o resto -- nunca derruba a resposta já gerada por causa de ajuste de billing, só loga se o débito extra falhar. */
  private async acertarReservaComCustoReal(contadorId: string, empresaId: string, reserva: number, custoReal: number, entrada: ConfiguracaoLlmGlobal): Promise<void> {
    const diferenca = reserva - custoReal;
    if (diferenca > 0) {
      await this.estornarCreditos.executar(contadorId, empresaId, diferenca, `Ajuste reserva->custo real (${entrada.provedorLlm}/${entrada.modelo})`);
    } else if (diferenca < 0) {
      try {
        await this.creditosRepositorio.debitar(contadorId, empresaId, TIPO_OPERACAO_TOKENS, -diferenca, `Ajuste: custo real excedeu a reserva (${entrada.provedorLlm}/${entrada.modelo})`);
      } catch (erro) {
        this.logger.error(`Falha ao debitar ajuste de subestimativa (${entrada.provedorLlm}/${entrada.modelo}), empresa ${empresaId}: ${(erro as Error).message}`);
      }
    }
  }
}
