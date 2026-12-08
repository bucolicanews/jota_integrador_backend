import { Inject, Injectable, Logger } from '@nestjs/common';
import { IngerirNotaFiscalUseCase } from '../../../notas-fiscais/aplicacao/casos-de-uso/ingerir-nota-fiscal.usecase';
import { NOTAS_FISCAIS_REPOSITORIO, NotasFiscaisRepositorioPort } from '../../../notas-fiscais/aplicacao/portas/notas-fiscais-repositorio.port';
import { classificarSchema, decodificarDocZip } from '../../dominio/doc-zip';
import { parseResNfe } from '../../dominio/parser-res-nfe';
import { DocZipRecebido } from '../../infraestrutura/soap/distribuicao-dfe-sefaz.client';
import { EnviarManifestacaoUseCase } from './enviar-manifestacao.usecase';
import { RegistrarEventoRecebidoUseCase } from './registrar-evento-recebido.usecase';

/**
 * Roteia 1 <docZip> já decodificado pro caso de uso certo, por schema:
 * - procNFe -> IngerirNotaFiscalUseCase SEM MUDANÇA (dedupe por chave já embutido lá --
 *   mesmo pipeline do agente local, segunda via nunca duplica).
 * - resNFe -> manda ciência (210210) só se a nota ainda não foi capturada -- nunca
 *   persiste nada em notas_fiscais a partir de um resumo sem itens/impostos.
 * - resEvento/procEventoNFe -> RegistrarEventoRecebidoUseCase.
 * - schema desconhecido -- loga e ignora, nunca lança (erro aqui não pode abortar o lote
 *   inteiro, ver isolamento por doc em SincronizarDistribuicaoDfeEmpresaUseCase).
 */
@Injectable()
export class ProcessarDocZipUseCase {
  private readonly logger = new Logger(ProcessarDocZipUseCase.name);

  constructor(
    private readonly ingerirNotaFiscal: IngerirNotaFiscalUseCase,
    @Inject(NOTAS_FISCAIS_REPOSITORIO) private readonly notasFiscaisRepositorio: NotasFiscaisRepositorioPort,
    private readonly enviarManifestacao: EnviarManifestacaoUseCase,
    private readonly registrarEventoRecebido: RegistrarEventoRecebidoUseCase,
  ) {}

  /** `notaImportada`: true só quando um procNFe resultou em nota NOVA (nunca conta duplicada -- o agente local pode ter capturado a mesma nota primeiro). Usado só pra resumo exibido ao usuário (ObterStatusDistribuicaoDfeUseCase/sincronizarRota), nunca pra decisão de negócio. */
  async executar(empresaId: string, docZip: DocZipRecebido): Promise<{ notaImportada: boolean }> {
    const xml = decodificarDocZip(docZip.conteudoBase64);
    const schema = classificarSchema(docZip.schema);

    switch (schema) {
      case 'procNFe': {
        const resultado = await this.ingerirNotaFiscal.executar(empresaId, xml);
        return { notaImportada: !resultado.duplicada };
      }

      case 'resNFe': {
        const resumo = parseResNfe(xml);
        const existente = await this.notasFiscaisRepositorio.buscarPorChave(empresaId, resumo.chaveAcesso);
        if (!existente) {
          await this.enviarManifestacao.executar(empresaId, resumo.chaveAcesso);
        }
        return { notaImportada: false };
      }

      case 'resEvento':
      case 'procEventoNFe':
        await this.registrarEventoRecebido.executar(empresaId, xml);
        return { notaImportada: false };

      default:
        this.logger.warn(`docZip NSU=${docZip.nsu} com schema desconhecido "${docZip.schema}" -- ignorado`);
        return { notaImportada: false };
    }
  }
}
