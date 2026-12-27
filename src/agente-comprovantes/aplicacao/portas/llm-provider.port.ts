import { DadosExtraidosComprovante } from '../../dominio/dados-extraidos-comprovante';
import { ProvedorLlm } from '../../dominio/configuracao-agente-comprovantes';

export interface LlmProviderPort {
  /** Chamada vision/documento -- envia o arquivo (PDF ou imagem) pro provedor configurado e extrai valor/data/categoria/descrição. Lança erro se o provedor recusar ou a resposta não bater no schema esperado (nunca inventa um valor pra não falhar silencioso). */
  extrairDadosComprovante(arquivo: Buffer, mimeType: string): Promise<DadosExtraidosComprovante>;
}

export const LLM_PROVIDER_FACTORY = Symbol('LLM_PROVIDER_FACTORY');

export interface LlmProviderFactoryPort {
  /** Instancia o adapter certo pro provedor, com a chave já decifrada -- nunca cacheada entre empresas (chave muda por tenant). `modelo` null/undefined usa o default hardcoded do adapter. */
  obter(provedor: ProvedorLlm, chaveApiDecifrada: string, modelo?: string | null): LlmProviderPort;
}
