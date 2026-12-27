import { InternalServerErrorException } from '@nestjs/common';
import OpenAI from 'openai';
import { DadosExtraidosComprovante } from '../../dominio/dados-extraidos-comprovante';
import { LlmProviderPort } from '../../aplicacao/portas/llm-provider.port';
import { JSON_SCHEMA_EXTRACAO_COMPROVANTE, PROMPT_EXTRACAO_COMPROVANTE } from './schema-extracao-comprovante';

/** Grok (xAI) é servido via SDK da OpenAI com baseURL própria -- mesmo contrato de responses.create. */
const MODELO_DEFAULT = 'grok-4.7';

export class GrokLlmProviderAdapter implements LlmProviderPort {
  private readonly client: OpenAI;
  private readonly modelo: string;

  constructor(chaveApiDecifrada: string, modelo?: string | null) {
    this.client = new OpenAI({ apiKey: chaveApiDecifrada, baseURL: 'https://api.x.ai/v1' });
    this.modelo = modelo || MODELO_DEFAULT;
  }

  async extrairDadosComprovante(arquivo: Buffer, mimeType: string): Promise<DadosExtraidosComprovante> {
    const base64 = arquivo.toString('base64');
    const conteudoArquivo =
      mimeType === 'application/pdf'
        ? ({ type: 'input_file' as const, filename: 'comprovante.pdf', file_data: `data:application/pdf;base64,${base64}` })
        : ({ type: 'input_image' as const, image_url: `data:${mimeType};base64,${base64}` });

    const resposta = await this.client.responses.create({
      model: this.modelo,
      input: [{ role: 'user', content: [conteudoArquivo, { type: 'input_text', text: PROMPT_EXTRACAO_COMPROVANTE }] }],
      text: { format: { type: 'json_schema', name: 'extracao_comprovante', schema: JSON_SCHEMA_EXTRACAO_COMPROVANTE, strict: true } },
    });

    if (!resposta.output_text) {
      throw new InternalServerErrorException('Grok não retornou extração estruturada do comprovante');
    }

    return JSON.parse(resposta.output_text) as DadosExtraidosComprovante;
  }
}
