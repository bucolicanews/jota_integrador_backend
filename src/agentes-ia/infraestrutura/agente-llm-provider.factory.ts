import { Injectable, NotImplementedException } from '@nestjs/common';
import { ProvedorLlmAgenteIa } from '../aplicacao/portas/agente-ia-llm-globais-repositorio.port';
import { AgenteLlmProviderFactoryPort } from '../aplicacao/portas/agente-llm-provider-factory.port';
import { AgenteLlmPort } from '../aplicacao/portas/agente-llm.port';
import { AnthropicAgenteLlmAdapter } from './anthropic-agente-llm.adapter';

/**
 * Só Anthropic tem adapter de chat real por ora. openai/grok/gemini são aceitos no
 * cadastro (mesmo enum do agente-comprovantes, pra não travar quem já tem chave desses
 * provedores) mas lançam erro aqui -- AgenteCadeiaLlmService trata como falha dessa
 * entrada e tenta a próxima da cadeia, nunca quebra a execução toda. Implementar os
 * outros é pendência futura, não fingir suporte que não existe.
 */
@Injectable()
export class AgenteLlmProviderFactory implements AgenteLlmProviderFactoryPort {
  obter(provedor: ProvedorLlmAgenteIa, chaveApiDecifrada: string, modelo: string | null): AgenteLlmPort {
    switch (provedor) {
      case 'anthropic':
        return new AnthropicAgenteLlmAdapter(chaveApiDecifrada, modelo);
      case 'openai':
      case 'grok':
      case 'gemini':
        throw new NotImplementedException(`Provedor "${provedor}" ainda não tem adapter de chat pra agentes-ia`);
    }
  }
}
