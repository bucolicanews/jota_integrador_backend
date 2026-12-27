import { Injectable } from '@nestjs/common';
import { LlmProviderFactoryPort, LlmProviderPort } from '../../aplicacao/portas/llm-provider.port';
import { ProvedorLlm } from '../../dominio/configuracao-agente-comprovantes';
import { AnthropicLlmProviderAdapter } from './anthropic-llm-provider.adapter';
import { OpenAiLlmProviderAdapter } from './openai-llm-provider.adapter';
import { GrokLlmProviderAdapter } from './grok-llm-provider.adapter';
import { GeminiLlmProviderAdapter } from './gemini-llm-provider.adapter';

/** Instancia por chamada -- a chave já vem decifrada do usecase e nunca é cacheada entre empresas. */
@Injectable()
export class LlmProviderFactory implements LlmProviderFactoryPort {
  obter(provedor: ProvedorLlm, chaveApiDecifrada: string): LlmProviderPort {
    switch (provedor) {
      case 'anthropic':
        return new AnthropicLlmProviderAdapter(chaveApiDecifrada);
      case 'openai':
        return new OpenAiLlmProviderAdapter(chaveApiDecifrada);
      case 'grok':
        return new GrokLlmProviderAdapter(chaveApiDecifrada);
      case 'gemini':
        return new GeminiLlmProviderAdapter(chaveApiDecifrada);
    }
  }
}
