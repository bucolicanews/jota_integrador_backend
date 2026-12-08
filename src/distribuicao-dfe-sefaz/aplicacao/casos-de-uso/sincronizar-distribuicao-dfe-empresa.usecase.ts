import { Inject, Injectable, Logger } from '@nestjs/common';
import { CERTIFICADOS_REPOSITORIO, CertificadosRepositorioPort } from '../../../certificados/aplicacao/portas/certificados-repositorio.port';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { C_STAT_CONSUMO_INDEVIDO, C_STAT_DOCUMENTOS_LOCALIZADOS, C_STAT_NENHUM_DOCUMENTO } from '../../dominio/estado-distribuicao-dfe';
import { DistribuicaoDfeSefazClient } from '../../infraestrutura/soap/distribuicao-dfe-sefaz.client';
import { DISTRIBUICAO_DFE_ESTADO_REPOSITORIO, DistribuicaoDfeEstadoRepositorioPort } from '../portas/distribuicao-dfe-estado-repositorio.port';
import { ProcessarDocZipUseCase } from './processar-doc-zip.usecase';

const MARGEM_LOCK_SEGUNDOS = 600;
const JANELA_ESPERA_PADRAO_MS = 60 * 60 * 1000; // 1h -- 137, 138-esgotado (ultNsu>=maxNsu) e 656.
const JANELA_ESPERA_ERRO_MS = 15 * 60 * 1000; // exceção de rede/parse/cert -- parece transiente, espera menor.
const MAX_ITERACOES = 20; // guarda contra maxNSU-drift causar loop infinito; ultNsu já foi salvo a cada lote, próximo tick do cron continua de onde parou.

/**
 * Máquina de estado 137/138/656 do NFeDistribuicaoDFe pra 1 empresa -- ver fluxo completo
 * no plano. `bloqueado_ate` é sempre escrito no `finally`, nunca pulado, mesmo em erro.
 */
@Injectable()
export class SincronizarDistribuicaoDfeEmpresaUseCase {
  private readonly logger = new Logger(SincronizarDistribuicaoDfeEmpresaUseCase.name);

  constructor(
    @Inject(CERTIFICADOS_REPOSITORIO) private readonly certificadosRepositorio: CertificadosRepositorioPort,
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(DISTRIBUICAO_DFE_ESTADO_REPOSITORIO) private readonly estadoRepositorio: DistribuicaoDfeEstadoRepositorioPort,
    private readonly distribuicaoDfeClient: DistribuicaoDfeSefazClient,
    private readonly processarDocZip: ProcessarDocZipUseCase,
  ) {}

  /** `notasImportadas`: resumo pro usuário (tela de Importação Automática) -- soma de todos os lotes processados nesta execução, nunca conta duplicada (ver ProcessarDocZipUseCase). */
  async executar(empresaId: string): Promise<{ notasImportadas: number }> {
    const refs = await this.certificadosRepositorio.buscarRefsAtivoPorEmpresa(empresaId);
    if (!refs) {
      this.logger.log(`Empresa ${empresaId} sem certificado A1 ativo -- pulando sincronização de distribuição DFe`);
      return { notasImportadas: 0 };
    }

    const empresa = await this.empresasRepositorio.buscarPorId(empresaId);
    if (!empresa) {
      this.logger.warn(`Empresa ${empresaId} não encontrada -- pulando sincronização de distribuição DFe`);
      return { notasImportadas: 0 };
    }

    const estado = await this.estadoRepositorio.reservarParaSincronizacao(empresaId, MARGEM_LOCK_SEGUNDOS);
    if (!estado) {
      // Já em andamento (outro processo/tick) ou ainda dentro da janela de espera 137/656 -- nunca é erro, só nada a fazer agora.
      return { notasImportadas: 0 };
    }

    let ultNsu = estado.ultNsu;
    let bloqueioFinalMs = JANELA_ESPERA_PADRAO_MS;
    let notasImportadas = 0;

    try {
      for (let iteracao = 0; iteracao < MAX_ITERACOES; iteracao++) {
        const resultado = await this.distribuicaoDfeClient.consultarPorNsu(empresaId, empresa.cnpj, ultNsu);

        if (resultado.cStat === C_STAT_DOCUMENTOS_LOCALIZADOS) {
          for (const docZip of resultado.docZips) {
            try {
              const { notaImportada } = await this.processarDocZip.executar(empresaId, docZip);
              if (notaImportada) notasImportadas++;
            } catch (erroDoc) {
              // Erro em 1 doc nunca aborta o lote -- os demais ainda são processados, e o
              // ultNSU ainda avança (o doc problemático fica só registrado no log).
              this.logger.error(
                `Falha ao processar docZip NSU=${docZip.nsu} schema=${docZip.schema} empresa=${empresaId}: ${(erroDoc as Error).message}`,
              );
            }
          }

          await this.estadoRepositorio.registrarLoteProcessado(empresaId, resultado.ultNsu, resultado.maxNsu);
          ultNsu = resultado.ultNsu;

          if (BigInt(resultado.ultNsu) < BigInt(resultado.maxNsu)) {
            continue; // mais documentos disponíveis -- consulta de novo imediatamente com o ultNSU atualizado.
          }
          return { notasImportadas };
        }

        if (resultado.cStat === C_STAT_NENHUM_DOCUMENTO) {
          return { notasImportadas };
        }

        if (resultado.cStat === C_STAT_CONSUMO_INDEVIDO) {
          this.logger.error(`SEFAZ retornou 656 (Consumo Indevido) pra empresa ${empresaId} -- bloqueando por 1h, nunca repetir antes disso`);
          return { notasImportadas };
        }

        // cStat inesperado -- trata como potencialmente persistente (mesma janela de 137/656), nunca repete na mesma execução.
        this.logger.warn(`cStat inesperado ${resultado.cStat} (${resultado.xMotivo}) pra empresa ${empresaId}`);
        return { notasImportadas };
      }
      this.logger.warn(`Empresa ${empresaId} atingiu o teto de ${MAX_ITERACOES} iterações num único ciclo -- continua no próximo tick do cron`);
      return { notasImportadas };
    } catch (erro) {
      bloqueioFinalMs = JANELA_ESPERA_ERRO_MS;
      throw erro;
    } finally {
      await this.estadoRepositorio.definirBloqueio(empresaId, new Date(Date.now() + bloqueioFinalMs));
    }
  }
}
