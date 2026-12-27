import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { CanalComprovante, ComprovanteRecebido } from '../../dominio/comprovante-recebido';
import { StorageComprovantesService } from '../../infraestrutura/storage-comprovantes.service';
import { COMPROVANTES_REPOSITORIO, ComprovantesRepositorioPort } from '../portas/comprovantes-repositorio.port';
import { LLM_PROVIDER_FACTORY, LlmProviderFactoryPort } from '../portas/llm-provider.port';
import { MAPEAMENTOS_CATEGORIA_CONTA_REPOSITORIO, MapeamentosCategoriaContaRepositorioPort } from '../portas/mapeamentos-categoria-conta-repositorio.port';
import { ObterConfiguracaoAgenteUseCase } from './obter-configuracao-agente.usecase';

export interface DadosProcessarComprovante {
  empresaId: string;
  arquivo: Buffer;
  mimeType: string;
  canal: CanalComprovante;
  telegramChatId?: string;
  telegramMessageId?: string;
  enviadoPor?: string;
}

const MIME_TIPOS_ACEITOS = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

/**
 * Pipeline único reusado pelos dois canais (upload direto na tela, ou Telegram) -- extrai,
 * resolve conta, deixa `aguardando_confirmacao`. Nunca posta lançamento sozinho: quem decide
 * isso é `ConfirmarLancamentoPropostoUseCase`, chamado só depois de confirmação humana.
 */
@Injectable()
export class ProcessarComprovanteUseCase {
  constructor(
    @Inject(COMPROVANTES_REPOSITORIO) private readonly comprovantes: ComprovantesRepositorioPort,
    @Inject(LLM_PROVIDER_FACTORY) private readonly llmProviderFactory: LlmProviderFactoryPort,
    @Inject(MAPEAMENTOS_CATEGORIA_CONTA_REPOSITORIO) private readonly mapeamentos: MapeamentosCategoriaContaRepositorioPort,
    private readonly storage: StorageComprovantesService,
    private readonly obterConfiguracao: ObterConfiguracaoAgenteUseCase,
  ) {}

  async executar(dados: DadosProcessarComprovante): Promise<ComprovanteRecebido> {
    if (!MIME_TIPOS_ACEITOS.includes(dados.mimeType)) {
      throw new BadRequestException('Arquivo precisa ser PDF ou imagem (jpeg/png/webp)');
    }

    const arquivoR2Key = await this.storage.enviar(dados.empresaId, dados.arquivo);

    let comprovante = await this.comprovantes.criar({
      empresaId: dados.empresaId,
      canal: dados.canal,
      telegramChatId: dados.telegramChatId,
      telegramMessageId: dados.telegramMessageId,
      enviadoPor: dados.enviadoPor,
      arquivoR2Key,
      arquivoMime: dados.mimeType,
    });

    try {
      const configuracao = await this.obterConfiguracao.executar(dados.empresaId);
      if (!configuracao || !configuracao.contaCaixaBancoPadraoId) {
        await this.comprovantes.marcarErro(comprovante.id, 'Configure o provedor de LLM e a conta caixa/banco padrão antes de mandar comprovante');
        return (await this.comprovantes.obterPorId(comprovante.id))!;
      }

      await this.comprovantes.marcarProcessando(comprovante.id);

      const provider = this.llmProviderFactory.obter(configuracao.provedorLlm, configuracao.chaveApi);
      const extraido = await provider.extrairDadosComprovante(dados.arquivo, dados.mimeType);

      const resolucao = await this.mapeamentos.resolverContaPorCategoria(dados.empresaId, extraido.categoriaSugerida);

      await this.comprovantes.marcarAguardandoConfirmacao(comprovante.id, {
        valorExtraido: extraido.valor,
        dataExtraida: extraido.data,
        categoriaSugerida: extraido.categoriaSugerida,
        categoriaMapeada: resolucao.mapeadoAutomaticamente,
        confiancaExtracao: extraido.confianca,
        contaDebitoId: resolucao.contaId,
        contaCreditoId: configuracao.contaCaixaBancoPadraoId,
        descricaoSugerida: extraido.descricaoSugerida,
      });
    } catch (erro) {
      await this.comprovantes.marcarErro(comprovante.id, (erro as Error).message ?? 'Falha ao processar comprovante');
    }

    comprovante = (await this.comprovantes.obterPorId(comprovante.id))!;
    return comprovante;
  }
}
