import { InternalServerErrorException } from '@nestjs/common';
import Anthropic from '@anthropic-ai/sdk';
import { AgenteLlmPort, RespostaAgenteLlm } from '../aplicacao/portas/agente-llm.port';
import { MAX_TOKENS_RESPOSTA_AGENTE } from '../dominio/estimativa-custo-llm';

const MODELO_DEFAULT = 'claude-sonnet-5';

/** Instanciado por chamada pela AgenteLlmProviderFactory, nunca cacheado entre empresas/entradas da cadeia -- a chave muda a cada uma (BYOK ou global). */
export class AnthropicAgenteLlmAdapter implements AgenteLlmPort {
  private readonly client: Anthropic;
  private readonly modelo: string;

  constructor(chaveApiDecifrada: string, modelo: string | null) {
    this.client = new Anthropic({ apiKey: chaveApiDecifrada });
    this.modelo = modelo || MODELO_DEFAULT;
  }

  async gerarResposta(systemPrompt: string, pergunta: string): Promise<RespostaAgenteLlm> {
    const mensagem = await this.client.messages.create({
      model: this.modelo,
      max_tokens: MAX_TOKENS_RESPOSTA_AGENTE,
      system: systemPrompt,
      messages: [{ role: 'user', content: pergunta }],
    });

    const bloco = mensagem.content.find((c) => c.type === 'text');
    if (!bloco || bloco.type !== 'text') throw new InternalServerErrorException('Anthropic não retornou resposta em texto');

    return {
      texto: bloco.text,
      tokensEntrada: mensagem.usage.input_tokens,
      tokensSaida: mensagem.usage.output_tokens,
    };
  }
}
