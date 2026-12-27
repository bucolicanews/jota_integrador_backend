import { InternalServerErrorException } from '@nestjs/common';
import { createPartFromBase64, GoogleGenAI, Type } from '@google/genai';
import { DadosExtraidosComprovante } from '../../dominio/dados-extraidos-comprovante';
import { LlmProviderPort } from '../../aplicacao/portas/llm-provider.port';
import { PROMPT_EXTRACAO_COMPROVANTE } from './schema-extracao-comprovante';

export class GeminiLlmProviderAdapter implements LlmProviderPort {
  private readonly client: GoogleGenAI;

  constructor(chaveApiDecifrada: string) {
    this.client = new GoogleGenAI({ apiKey: chaveApiDecifrada });
  }

  async extrairDadosComprovante(arquivo: Buffer, mimeType: string): Promise<DadosExtraidosComprovante> {
    const parteArquivo = createPartFromBase64(arquivo.toString('base64'), mimeType);

    const resposta = await this.client.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: [{ role: 'user', parts: [{ text: PROMPT_EXTRACAO_COMPROVANTE }, parteArquivo] }],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            valor: { type: Type.NUMBER },
            data: { type: Type.STRING },
            categoriaSugerida: { type: Type.STRING },
            descricaoSugerida: { type: Type.STRING },
            confianca: { type: Type.NUMBER },
          },
          required: ['valor', 'data', 'categoriaSugerida', 'descricaoSugerida', 'confianca'],
        },
      },
    });

    if (!resposta.text) {
      throw new InternalServerErrorException('Gemini não retornou extração estruturada do comprovante');
    }

    return JSON.parse(resposta.text) as DadosExtraidosComprovante;
  }
}
