import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { CofreCriptografiaService } from '../../../common/cofre/cofre-criptografia.service';
import { CanalComprovante, ComprovanteRecebido } from '../../dominio/comprovante-recebido';
import { DadosExtraidosComprovante } from '../../dominio/dados-extraidos-comprovante';
import { StorageComprovantesService } from '../../infraestrutura/storage-comprovantes.service';
import { COMPROVANTES_REPOSITORIO, ComprovantesRepositorioPort } from '../portas/comprovantes-repositorio.port';
import { CONFIGURACAO_AGENTE_EMPRESA_REPOSITORIO, ConfiguracaoAgenteEmpresaRepositorioPort } from '../portas/configuracao-agente-empresa-repositorio.port';
import { CONFIGURACOES_LLM_REPOSITORIO, ConfiguracoesLlmRepositorioPort } from '../portas/configuracoes-llm-repositorio.port';
import { LLM_PROVIDER_FACTORY, LlmProviderFactoryPort } from '../portas/llm-provider.port';
import { MAPEAMENTOS_CATEGORIA_CONTA_REPOSITORIO, MapeamentosCategoriaContaRepositorioPort } from '../portas/mapeamentos-categoria-conta-repositorio.port';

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

/** Confiança mínima pra aceitar o resultado sem tentar o próximo provedor da cadeia. */
const LIMIAR_CONFIANCA = 0.7;

/**
 * Pipeline único reusado pelos dois canais (upload direto na tela, ou Telegram) -- extrai,
 * resolve conta, deixa `aguardando_confirmacao`. Nunca posta lançamento sozinho: quem decide
 * isso é `ConfirmarLancamentoPropostoUseCase`, chamado só depois de confirmação humana.
 *
 * Percorre a cadeia de provedores de LLM da empresa em ordem (mais barato/fraco primeiro,
 * decisão da própria empresa) -- escala pro próximo quando a confiança vier abaixo de
 * `LIMIAR_CONFIANCA` OU o provedor falhar de verdade (erro de API). Se nenhum provedor
 * bater o limiar, usa o melhor resultado (maior confiança) que conseguiu, em vez de
 * descartar tudo -- confiança baixa já fica visível na revisão manual.
 */
@Injectable()
export class ProcessarComprovanteUseCase {
  constructor(
    @Inject(COMPROVANTES_REPOSITORIO) private readonly comprovantes: ComprovantesRepositorioPort,
    @Inject(CONFIGURACAO_AGENTE_EMPRESA_REPOSITORIO) private readonly configuracaoEmpresa: ConfiguracaoAgenteEmpresaRepositorioPort,
    @Inject(CONFIGURACOES_LLM_REPOSITORIO) private readonly configuracoesLlm: ConfiguracoesLlmRepositorioPort,
    @Inject(LLM_PROVIDER_FACTORY) private readonly llmProviderFactory: LlmProviderFactoryPort,
    @Inject(MAPEAMENTOS_CATEGORIA_CONTA_REPOSITORIO) private readonly mapeamentos: MapeamentosCategoriaContaRepositorioPort,
    private readonly storage: StorageComprovantesService,
    private readonly cofre: CofreCriptografiaService,
  ) {}

  async executar(dados: DadosProcessarComprovante): Promise<ComprovanteRecebido> {
    if (!MIME_TIPOS_ACEITOS.includes(dados.mimeType)) {
      throw new BadRequestException('Arquivo precisa ser PDF ou imagem (jpeg/png/webp)');
    }

    const arquivoR2Key = await this.storage.enviar(dados.empresaId, dados.arquivo);

    const comprovante = await this.comprovantes.criar({
      empresaId: dados.empresaId,
      canal: dados.canal,
      telegramChatId: dados.telegramChatId,
      telegramMessageId: dados.telegramMessageId,
      enviadoPor: dados.enviadoPor,
      arquivoR2Key,
      arquivoMime: dados.mimeType,
    });

    try {
      const configEmpresa = await this.configuracaoEmpresa.obterPorEmpresa(dados.empresaId);
      if (!configEmpresa || !configEmpresa.contaCaixaBancoPadraoId) {
        await this.comprovantes.marcarErro(comprovante.id, 'Configure a conta caixa/banco padrão antes de mandar comprovante');
        return (await this.comprovantes.obterPorId(comprovante.id))!;
      }

      const cadeia = (await this.configuracoesLlm.listarPorEmpresa(dados.empresaId)).filter((c) => c.ativo);
      if (cadeia.length === 0) {
        await this.comprovantes.marcarErro(comprovante.id, 'Configure ao menos um provedor de LLM antes de mandar comprovante');
        return (await this.comprovantes.obterPorId(comprovante.id))!;
      }

      await this.comprovantes.marcarProcessando(comprovante.id);

      let melhorResultado: DadosExtraidosComprovante | null = null;
      let ultimoErro: Error | null = null;

      for (const config of cadeia) {
        try {
          const chaveDecifrada = this.cofre.decifrar(config.chaveApiCifrada).toString('utf-8');
          const provider = this.llmProviderFactory.obter(config.provedorLlm, chaveDecifrada, config.modelo);
          const extraido = await provider.extrairDadosComprovante(dados.arquivo, dados.mimeType);

          if (!melhorResultado || extraido.confianca > melhorResultado.confianca) melhorResultado = extraido;
          if (extraido.confianca >= LIMIAR_CONFIANCA) break;
        } catch (erro) {
          ultimoErro = erro as Error;
        }
      }

      if (!melhorResultado) {
        await this.comprovantes.marcarErro(comprovante.id, ultimoErro?.message ?? 'Nenhum provedor da cadeia conseguiu ler o comprovante');
        return (await this.comprovantes.obterPorId(comprovante.id))!;
      }

      const resolucao = await this.mapeamentos.resolverContaPorCategoria(dados.empresaId, melhorResultado.categoriaSugerida);

      await this.comprovantes.marcarAguardandoConfirmacao(comprovante.id, {
        valorExtraido: melhorResultado.valor,
        dataExtraida: melhorResultado.data,
        categoriaSugerida: melhorResultado.categoriaSugerida,
        categoriaMapeada: resolucao.mapeadoAutomaticamente,
        confiancaExtracao: melhorResultado.confianca,
        contaDebitoId: resolucao.contaId,
        contaCreditoId: configEmpresa.contaCaixaBancoPadraoId,
        descricaoSugerida: melhorResultado.descricaoSugerida,
      });
    } catch (erro) {
      await this.comprovantes.marcarErro(comprovante.id, (erro as Error).message ?? 'Falha ao processar comprovante');
    }

    return (await this.comprovantes.obterPorId(comprovante.id))!;
  }
}
