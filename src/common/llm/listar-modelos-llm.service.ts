import { BadRequestException, Injectable } from '@nestjs/common';
import Anthropic from '@anthropic-ai/sdk';
import { GoogleGenAI } from '@google/genai';
import OpenAI from 'openai';

export type ProvedorLlmSuportado = 'anthropic' | 'openai' | 'grok' | 'gemini';

/**
 * Valida a chave de API conectando direto no provedor e devolve os modelos reais
 * disponíveis pra essa chave -- usado por todo formulário de LLM do sistema (cadeia
 * global, BYOK de agentes-ia, provedores de agente-comprovantes) pra trocar o campo
 * "Modelo" de texto livre por um select alimentado de verdade, nunca nome digitado a mão.
 * Erro de autenticação do provedor vira 400 com a mensagem original. Sem dependências de
 * módulo -- fica em common pra não criar acoplamento entre agentes-ia e agente-comprovantes.
 */
@Injectable()
export class ListarModelosLlmService {
  async executar(provedor: ProvedorLlmSuportado, chaveApi: string): Promise<string[]> {
    try {
      switch (provedor) {
        case 'anthropic':
          return await this.listarAnthropic(chaveApi);
        case 'openai':
          return await this.listarOpenAi(chaveApi);
        case 'grok':
          return await this.listarOpenAi(chaveApi, 'https://api.x.ai/v1');
        case 'gemini':
          return await this.listarGemini(chaveApi);
      }
    } catch (e: any) {
      throw new BadRequestException(`Não foi possível validar a chave: ${e.message ?? 'erro desconhecido'}`);
    }
  }

  private async listarAnthropic(chaveApi: string): Promise<string[]> {
    const client = new Anthropic({ apiKey: chaveApi });
    const modelos: string[] = [];
    for await (const modelo of client.models.list()) modelos.push(modelo.id);
    return modelos;
  }

  private async listarOpenAi(chaveApi: string, baseURL?: string): Promise<string[]> {
    const client = new OpenAI({ apiKey: chaveApi, ...(baseURL ? { baseURL } : {}) });
    const modelos: string[] = [];
    for await (const modelo of client.models.list()) modelos.push(modelo.id);
    return modelos.sort();
  }

  private async listarGemini(chaveApi: string): Promise<string[]> {
    const client = new GoogleGenAI({ apiKey: chaveApi });
    const pager = await client.models.list();
    const modelos: string[] = [];
    for await (const modelo of pager) {
      const nome = (modelo.name ?? '').replace(/^models\//, '');
      if (nome) modelos.push(nome);
    }
    return modelos;
  }
}
