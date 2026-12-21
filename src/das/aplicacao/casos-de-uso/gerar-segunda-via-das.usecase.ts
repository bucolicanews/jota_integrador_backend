import { BadRequestException, ForbiddenException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { DebitarCreditosUseCase } from '../../../creditos/aplicacao/casos-de-uso/debitar-creditos.usecase';
import { EstornarCreditosUseCase } from '../../../creditos/aplicacao/casos-de-uso/estornar-creditos.usecase';
import { custoDaOperacao } from '../../../creditos/dominio/credito';
import { SaldoInsuficienteError } from '../../../creditos/aplicacao/portas/creditos-repositorio.port';
import { ExigirAssinaturaAtivaUseCase } from '../../../assinaturas/aplicacao/casos-de-uso/exigir-assinatura-ativa.usecase';
import {
  EMPRESAS_REPOSITORIO,
  Empresa,
  EmpresasRepositorioPort,
} from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import {
  CONSULTAS_SERPRO_REPOSITORIO,
  ConsultasSerproRepositorioPort,
} from '../../../serpro/aplicacao/portas/consultas-serpro-repositorio.port';
import { SERPRO_GATEWAY, SerproGatewayPort } from '../../../serpro/aplicacao/portas/serpro-gateway.port';
import {
  VERIFICAR_ACESSO_SERPRO,
  VerificarAcessoSerproPort,
} from '../../../serpro/aplicacao/portas/verificar-acesso-serpro.port';
import { competenciaParaAAAAMM, DasItem, RegimeDas } from '../../dominio/das';
import { StorageDasService } from '../../infraestrutura/storage-das.service';
import { DAS_REPOSITORIO, DasRepositorioPort } from '../portas/das-repositorio.port';
import { VerificarCotaIncluidaUseCase } from './verificar-cota-incluida.usecase';

const ID_SISTEMA_PGDASD = 'PGDASD';
const ID_SERVICO_GERAR_DAS = 'GERARDAS12';
const CUSTO_SIMPLES_NACIONAL = 'PGDAS';

const ID_SISTEMA_PGMEI = 'PGMEI';
const ID_SERVICO_DAS_COD_BARRAS = 'GERARDASCODBARRA22';
const CUSTO_MEI = 'DAS';

export type ResultadoSegundaViaDas =
  | { tipo: 'pdf'; url: string; expiraEmSegundos: number }
  | {
      tipo: 'codigo_barras';
      codigoDeBarras: string[];
      numeroDocumento: string | null;
      vencimento: string | null;
      valorTotal: number | null;
    };

/**
 * 2ª via REAL -- diferente do Extrato (CONSEXTRATO16, usecase de sincronização), que é só
 * um relatório de apuração. Dois regimes, dois serviços SERPRO diferentes (PGDASD devolve
 * PDF; PGMEI só devolve código de barras, sem PDF -- ver `extrairCodigoBarrasMei`):
 * - simples_nacional: GERARDAS12, shape (`dados.pdf` + `dados[0].detalhamentoDas.*`)
 *   CONFIRMADO contra produção em 2026-10-21.
 * - mei: GERARDASCODBARRA22, shape (`dados[0].detalhamento.*`) NUNCA testado contra o
 *   SERPRO (mesma ressalva de `gerar-das-codigo-barras-mei.usecase.ts`, inferido da doc).
 *
 * Sob demanda (nunca no sync automático/cron) -- o valor muda com juros/multa quando
 * vencido, então sempre gera de novo no clique (não reusa um PDF/código salvo antes).
 */
@Injectable()
export class GerarSegundaViaDasUseCase {
  private readonly logger = new Logger(GerarSegundaViaDasUseCase.name);

  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(VERIFICAR_ACESSO_SERPRO) private readonly verificarAcesso: VerificarAcessoSerproPort,
    @Inject(SERPRO_GATEWAY) private readonly gateway: SerproGatewayPort,
    @Inject(CONSULTAS_SERPRO_REPOSITORIO) private readonly consultasRepositorio: ConsultasSerproRepositorioPort,
    private readonly exigirAssinaturaAtiva: ExigirAssinaturaAtivaUseCase,
    @Inject(DAS_REPOSITORIO) private readonly dasRepositorio: DasRepositorioPort,
    private readonly storage: StorageDasService,
    private readonly debitarCreditos: DebitarCreditosUseCase,
    private readonly estornarCreditos: EstornarCreditosUseCase,
    private readonly verificarCotaIncluida: VerificarCotaIncluidaUseCase,
  ) {}

  async executar(empresaId: string, dasId: string, dataConsolidacaoIso?: string): Promise<ResultadoSegundaViaDas> {
    const empresa = await this.empresasRepositorio.buscarPorId(empresaId);
    if (!empresa) {
      throw new NotFoundException('Empresa não encontrada');
    }
    if (empresa.regimeTributario !== 'simples_nacional' && empresa.regimeTributario !== 'mei') {
      throw new BadRequestException('2ª via real só disponível pra empresas MEI ou Simples Nacional ME/EPP');
    }

    const acesso = await this.verificarAcesso.possuiAcessoValido(empresaId);
    if (!acesso.valido) {
      throw new ForbiddenException(acesso.motivo ?? 'Empresa sem acesso válido ao SERPRO');
    }

    const regime = empresa.regimeTributario as RegimeDas;
    const item = await this.dasRepositorio.buscarPorId(dasId, regime);
    if (!item || item.empresaId !== empresaId) {
      throw new NotFoundException('DAS não encontrado');
    }

    const planoId = await this.exigirAssinaturaAtiva.executar(empresaId);
    const dataConsolidacao = this.resolverDataConsolidacao(dataConsolidacaoIso);
    const periodoApuracao = competenciaParaAAAAMM(item.competencia);

    return regime === 'simples_nacional'
      ? this.gerarSegundaViaSimplesNacional(empresa, planoId, item, periodoApuracao, dataConsolidacao)
      : this.gerarSegundaViaMei(empresa, planoId, item, periodoApuracao, dataConsolidacao);
  }

  /**
   * SERPRO rejeita "hoje" ou antes (confirmado contra produção: "Data de consolidação em
   * formato incorreto ou anterior/igual à data atual") -- precisa ser estritamente futura.
   * Quem chama escolhe até quando o boleto fica válido pra pagar (ex: fim do mês, pra não
   * precisar reemitir a cada dia de um DAS vencido) -- "amanhã" só como fallback mínimo se
   * nada for informado.
   */
  private resolverDataConsolidacao(dataConsolidacaoIso?: string): string {
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    let dataAlvo: Date;
    if (dataConsolidacaoIso) {
      dataAlvo = new Date(`${dataConsolidacaoIso}T00:00:00`);
      if (Number.isNaN(dataAlvo.getTime()) || dataAlvo <= hoje) {
        throw new BadRequestException('dataConsolidacao precisa ser uma data válida e estritamente futura');
      }
    } else {
      dataAlvo = new Date(hoje);
      dataAlvo.setDate(dataAlvo.getDate() + 1);
    }
    return dataAlvo.toISOString().slice(0, 10).replace(/-/g, '');
  }

  private async gerarSegundaViaSimplesNacional(
    empresa: Empresa,
    planoId: string | null,
    item: DasItem,
    periodoApuracao: string,
    dataConsolidacao: string,
  ): Promise<ResultadoSegundaViaDas> {
    const dentroDaCota = await this.verificarCotaIncluida.executar(empresa.id, planoId, ID_SISTEMA_PGDASD);
    if (!dentroDaCota) {
      try {
        await this.debitarCreditos.executar(empresa.contadorId, empresa.id, CUSTO_SIMPLES_NACIONAL, `Gerar 2ª via do DAS -- competência ${item.competencia}`);
      } catch (erro) {
        if (erro instanceof SaldoInsuficienteError) {
          throw new ForbiddenException('Saldo de créditos insuficiente pra gerar a 2ª via do DAS');
        }
        throw erro;
      }
    }

    let sucesso = false;
    let codigoErro: string | null = null;
    let corpo: unknown = null;
    try {
      const resposta = await this.gateway.consultar({
        idSistema: ID_SISTEMA_PGDASD,
        idServico: ID_SERVICO_GERAR_DAS,
        contribuinteCnpj: empresa.cnpj,
        empresaId: empresa.id,
        modoAcessoSerpro: empresa.modoAcessoSerpro,
        dados: JSON.stringify({ periodoApuracao, dataConsolidacao }),
        // GERARDAS12 é "Emitir", não "Consultar" (confirmado contra a doc oficial depois
        // de um 400 real -- ver comentário em FuncionalidadeSerpro).
        funcionalidade: 'Emitir',
      });
      sucesso = resposta.sucesso;
      corpo = resposta.corpo;
      if (!sucesso) codigoErro = `HTTP_${resposta.statusHttp}`;
    } catch (erro) {
      codigoErro = 'ERRO_COMUNICACAO';
      this.logger.error(`Falha ao chamar SERPRO (${ID_SISTEMA_PGDASD}/${ID_SERVICO_GERAR_DAS}): ${(erro as Error).message}`);
    }

    if (!sucesso && !dentroDaCota) {
      await this.estornarCreditos.executar(
        empresa.contadorId,
        empresa.id,
        custoDaOperacao(CUSTO_SIMPLES_NACIONAL),
        `Gerar 2ª via do DAS falhou (${codigoErro})`,
      );
    }

    await this.consultasRepositorio.registrar({
      contadorId: empresa.contadorId,
      empresaId: empresa.id,
      idSistema: ID_SISTEMA_PGDASD,
      idServico: ID_SERVICO_GERAR_DAS,
      sucesso,
      codigoErro,
      creditosConsumidos: sucesso && !dentroDaCota ? custoDaOperacao(CUSTO_SIMPLES_NACIONAL) : 0,
    });

    if (!sucesso) {
      this.lancarErroSerpro(corpo);
    }

    const gerado = this.extrairGerarDas(corpo);
    if (!gerado?.pdfBase64) {
      throw new BadRequestException('SERPRO não devolveu o PDF da 2ª via nesta tentativa');
    }

    const pdfStorageRef = await this.storage.armazenar(empresa.id, item.competencia, gerado.pdfBase64);
    await this.dasRepositorio.atualizarSegundaVia(item.id, {
      valorDas: gerado.valorTotal,
      vencimento: gerado.vencimento,
      pdfSegundaViaStorageRef: pdfStorageRef,
    });

    const assinado = await this.storage.gerarUrlAssinada(pdfStorageRef);
    return { tipo: 'pdf', ...assinado };
  }

  /** PGMEI/GERARDASCODBARRA22 nunca gera PDF -- só o boleto estruturado (código de barras, linha digitável implícita, vencimento, valor). Não grava em `das` (sem pdfStorageRef pra guardar) -- cada clique é uma emissão nova, igual ao Simples Nacional. */
  private async gerarSegundaViaMei(
    empresa: Empresa,
    planoId: string | null,
    item: DasItem,
    periodoApuracao: string,
    dataConsolidacao: string,
  ): Promise<ResultadoSegundaViaDas> {
    const dentroDaCota = await this.verificarCotaIncluida.executar(empresa.id, planoId, ID_SISTEMA_PGMEI);
    if (!dentroDaCota) {
      try {
        await this.debitarCreditos.executar(empresa.contadorId, empresa.id, CUSTO_MEI, `Gerar 2ª via do DAS MEI -- competência ${item.competencia}`);
      } catch (erro) {
        if (erro instanceof SaldoInsuficienteError) {
          throw new ForbiddenException('Saldo de créditos insuficiente pra gerar a 2ª via do DAS');
        }
        throw erro;
      }
    }

    let sucesso = false;
    let codigoErro: string | null = null;
    let corpo: unknown = null;
    try {
      const resposta = await this.gateway.consultar({
        idSistema: ID_SISTEMA_PGMEI,
        idServico: ID_SERVICO_DAS_COD_BARRAS,
        contribuinteCnpj: empresa.cnpj,
        empresaId: empresa.id,
        modoAcessoSerpro: empresa.modoAcessoSerpro,
        dados: JSON.stringify({ periodoApuracao, dataConsolidacao }),
        funcionalidade: 'Emitir',
      });
      sucesso = resposta.sucesso;
      corpo = resposta.corpo;
      if (!sucesso) codigoErro = `HTTP_${resposta.statusHttp}`;
    } catch (erro) {
      codigoErro = 'ERRO_COMUNICACAO';
      this.logger.error(`Falha ao chamar SERPRO (${ID_SISTEMA_PGMEI}/${ID_SERVICO_DAS_COD_BARRAS}): ${(erro as Error).message}`);
    }

    if (!sucesso && !dentroDaCota) {
      await this.estornarCreditos.executar(
        empresa.contadorId,
        empresa.id,
        custoDaOperacao(CUSTO_MEI),
        `Gerar 2ª via do DAS MEI falhou (${codigoErro})`,
      );
    }

    await this.consultasRepositorio.registrar({
      contadorId: empresa.contadorId,
      empresaId: empresa.id,
      idSistema: ID_SISTEMA_PGMEI,
      idServico: ID_SERVICO_DAS_COD_BARRAS,
      sucesso,
      codigoErro,
      creditosConsumidos: sucesso && !dentroDaCota ? custoDaOperacao(CUSTO_MEI) : 0,
    });

    if (!sucesso) {
      this.lancarErroSerpro(corpo);
    }

    const gerado = this.extrairCodigoBarrasMei(corpo);
    if (!gerado || gerado.codigoDeBarras.length === 0) {
      throw new BadRequestException('SERPRO não devolveu o código de barras da 2ª via nesta tentativa');
    }

    return {
      tipo: 'codigo_barras',
      codigoDeBarras: gerado.codigoDeBarras,
      numeroDocumento: gerado.numeroDocumento,
      vencimento: gerado.vencimento,
      valorTotal: gerado.valorTotal,
    };
  }

  /** Confirmado contra produção em 2026-10-21 -- código oficial do SERPRO pra "esta data ainda não tem Taxa Selic publicada". */
  private lancarErroSerpro(corpo: unknown): never {
    if (this.extrairMensagemSelicAusente(corpo)) {
      throw new BadRequestException(
        'O SERPRO ainda não tem a taxa Selic cadastrada pra essa data -- escolha uma data mais próxima (poucos dias no futuro) e tente de novo',
      );
    }
    throw new BadRequestException('Não foi possível gerar a 2ª via junto ao SERPRO agora -- tente novamente em instantes');
  }

  private extrairMensagemSelicAusente(corpo: unknown): boolean {
    const mensagens = (corpo as { mensagens?: Array<{ codigo?: string }> } | null)?.mensagens;
    return Array.isArray(mensagens) && mensagens.some((m) => m.codigo?.includes('MSG_ISN_004'));
  }

  /**
   * CONFIRMADO contra o SERPRO de produção em 2026-10-21 -- a doc oficial erra em DOIS
   * pontos: (1) `dados` é um ARRAY `[{...}]`, não um objeto direto -- pega sempre o
   * primeiro item; (2) o campo chama `detalhamentoDas`, não `detalhamento` como a doc
   * descreve. `dados.pdf` + `dados[0].detalhamentoDas.{dataVencimento,valores.total}`.
   */
  private extrairGerarDas(corpo: unknown): { pdfBase64: string | null; vencimento: string | null; valorTotal: number | null } | null {
    try {
      const corpoObj = corpo as { dados?: string };
      if (!corpoObj?.dados) return null;
      const parsed = JSON.parse(corpoObj.dados) as Array<{
        pdf?: string;
        detalhamentoDas?: { dataVencimento?: string; valores?: { total?: number } };
      }>;
      const item = Array.isArray(parsed) ? parsed[0] : undefined;
      if (!item) return null;

      const dataVencimento = item.detalhamentoDas?.dataVencimento ?? null;
      const vencimento = dataVencimento && dataVencimento.length === 8
        ? `${dataVencimento.slice(0, 4)}-${dataVencimento.slice(4, 6)}-${dataVencimento.slice(6, 8)}`
        : null;
      return {
        pdfBase64: item.pdf ?? null,
        vencimento,
        valorTotal: item.detalhamentoDas?.valores?.total ?? null,
      };
    } catch {
      return null;
    }
  }

  /** Mesmo shape (NUNCA testado contra o SERPRO) de `gerar-das-codigo-barras-mei.usecase.ts`: `dados[0].detalhamento.*`, sem o `Das` no nome do campo (diferente de GERARDAS12). */
  private extrairCodigoBarrasMei(
    corpo: unknown,
  ): { numeroDocumento: string | null; vencimento: string | null; valorTotal: number | null; codigoDeBarras: string[] } | null {
    try {
      const corpoObj = corpo as { dados?: string };
      if (!corpoObj?.dados) return null;
      const parsed = JSON.parse(corpoObj.dados) as Array<{
        detalhamento?: {
          numeroDocumento?: string;
          dataVencimento?: string;
          valores?: { total?: number };
          codigoDeBarras?: string[];
        };
      }>;
      const item = Array.isArray(parsed) ? parsed[0] : undefined;
      if (!item?.detalhamento) return null;

      const dataVencimento = item.detalhamento.dataVencimento ?? null;
      const vencimento = dataVencimento && dataVencimento.length === 8
        ? `${dataVencimento.slice(0, 4)}-${dataVencimento.slice(4, 6)}-${dataVencimento.slice(6, 8)}`
        : null;
      return {
        numeroDocumento: item.detalhamento.numeroDocumento ?? null,
        vencimento,
        valorTotal: item.detalhamento.valores?.total ?? null,
        codigoDeBarras: item.detalhamento.codigoDeBarras ?? [],
      };
    } catch {
      return null;
    }
  }
}
