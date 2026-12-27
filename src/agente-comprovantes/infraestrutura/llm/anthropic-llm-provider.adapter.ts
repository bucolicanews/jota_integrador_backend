import { InternalServerErrorException } from '@nestjs/common';
import Anthropic from '@anthropic-ai/sdk';
import { jsonSchemaOutputFormat } from '@anthropic-ai/sdk/helpers/json-schema';
import { DadosExtraidosComprovante } from '../../dominio/dados-extraidos-comprovante';
import { LlmProviderPort } from '../../aplicacao/portas/llm-provider.port';
import { JSON_SCHEMA_EXTRACAO_COMPROVANTE, PROMPT_EXTRACAO_COMPROVANTE } from './schema-extracao-comprovante';

const MODELO_DEFAULT = 'claude-sonnet-5-5';

export class AnthropicLlmProviderAdapter implements LlmProviderPort {
  private readonly client: Anthropic;
  private readonly modelo: string;

  constructor(chaveApiDecifrada: string, modelo?: string | null) {
    this.client = new Anthropic({ apiKey: chaveApiDecifrada });
    this.modelo = modelo || MODELO_DEFAULT;
  }

  async extrairDadosComprovante(arquivo: Buffer, mimeType: string): Promise<DadosExtraidosComprovante> {
    const bloco =
      mimeType === 'application/pdf'
        ? ({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: arquivo.toString('base64') } } as const)
        : ({ type: 'image', source: { type: 'base64', media_type: mimeType as 'image/jpeg' | 'image/png', data: arquivo.toString('base64') } } as const);

    const mensagem = await this.client.messages.parse({
      model: this.modelo,
      max_tokens: 1024,
      messages: [{ role: 'user', content: [bloco, { type: 'text', text: PROMPT_EXTRACAO_COMPROVANTE }] }],
      output_config: { format: jsonSchemaOutputFormat(JSON_SCHEMA_EXTRACAO_COMPROVANTE) },
    });

    if (!mensagem.parsed_output) {
      throw new InternalServerErrorException('Anthropic não retornou extração estruturada do comprovante');
    }

    return mensagem.parsed_output as DadosExtraidosComprovante;
  }
}
