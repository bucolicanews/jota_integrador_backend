import { BadRequestException, ForbiddenException, Inject, Injectable, Logger } from '@nestjs/common';
// Build "legacy" (sem depender de DOM/Worker do browser) -- a engine "normal" do pdfjs-dist
// pressupõe ambiente de navegador. Versão vendorizada e antiga dentro do pacote pdf-parse
// (pdf.js v1.10.100, de 2017) quebrava com "bad XRef entry" em PDFs reais do SERPRO
// (confirmado contra produção em 2026-10-21) -- pdfjs-dist mantido pela Mozilla reconstrói
// a tabela xref corrompida automaticamente, por isso a troca.
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.js';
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
import { FuncionalidadeSerpro, SERPRO_GATEWAY, SerproGatewayPort } from '../../../serpro/aplicacao/portas/serpro-gateway.port';
import {
  VERIFICAR_ACESSO_SERPRO,
  VerificarAcessoSerproPort,
} from '../../../serpro/aplicacao/portas/verificar-acesso-serpro.port';
import { RegimeDas, competenciaParaAAAAMM, competenciasNoIntervalo, janelaPadraoCompetencias, vencimentoPadrao } from '../../dominio/das';
import { StorageDasService } from '../../infraestrutura/storage-das.service';
import { DAS_REPOSITORIO, DasRepositorioPort } from '../portas/das-repositorio.port';
import { GerarProvisaoDasUseCase } from './gerar-provisao-das.usecase';
import { VerificarCotaIncluidaUseCase } from './verificar-cota-incluida.usecase';

const ID_SISTEMA_PGMEI = 'PGMEI';
const ID_SERVICO_GERAR_DAS_PDF_MEI = 'GERARDASPDF21';

const ID_SISTEMA_PGDASD = 'PGDASD';
const ID_SERVICO_CONSULTAR_DECLARACOES = 'CONSDECLARACAO13';
const ID_SERVICO_CONSULTAR_EXTRATO = 'CONSEXTRATO16';
const ID_SERVICO_CONSULTAR_RECIBO = 'CONSDECREC15';

const ID_SISTEMA_PAGTOWEB = 'PAGTOWEB';
const ID_SERVICO_CONSULTAR_PAGAMENTOS = 'PAGAMENTOS71';

const CUSTO_MEI = 'DAS';
const CUSTO_SIMPLES_NACIONAL = 'PGDAS';
const CUSTO_PAGAMENTO = 'CONSULTA_PAGAMENTO_DAS';

/** Janela de competências verificadas por sync -- mês atual + 2 anteriores (mesmo raciocínio de "sem paginação automática" do caixa_postal: cobrir tudo historicamente custaria crédito sem limite). Exportada -- EstimarSincronizacaoDasUseCase usa o mesmo default quando o usuário não escolhe intervalo. */
export const MESES_JANELA_SINCRONIZACAO = 3;

interface ResultadoSincronizacao {
  competenciasNovas: number;
  pagamentosAtualizados: number;
  /** Quantos DAS a vencer/vencido ficaram sem lançamento de provisão por falta de config -- sinaliza o frontend a mostrar o aviso (ver GerarProvisaoDasUseCase). */
  pendentesSemConfiguracao: number;
}

export interface FiltroCompetenciaSincronizacao {
  competenciaInicio?: string;
  competenciaFim?: string;
}

/**
 * Sincroniza o DAS de UMA empresa com o SERPRO. Chamado pelo cron (todas as empresas
 * mei/simples_nacional) e pelo endpoint manual `POST .../das/sincronizar` (uma só, sob
 * demanda). Nunca reimplementa envelope/auth/erro do gateway -- só orquestra.
 *
 * STATUS DE CONFIRMAÇÃO (testado contra o ambiente trial real em 2026-10-20, não só
 * lendo doc -- mesma prática já usada em caixa_postal/CCMEI):
 * - `CONSDECLARACAO13`/`extrairDeclaracoes` e `CONSEXTRATO16`/`extrairExtrato`:
 *   CONFIRMADOS com chamada real (CNPJ trial 00000000000000). Nenhum dos dois devolve
 *   valor/vencimento estruturado -- só `dasPago` (via CONSDECLARACAO13) e o PDF em
 *   base64 (via CONSEXTRATO16). `valorDas` fica `null` até existir uma fonte
 *   estruturada confirmada; `vencimento` usa `vencimentoPadrao()` (regra legal
 *   aproximada: dia 20 do mês seguinte).
 * - `GERARDASPDF21`/`extrairDasMei`: CONFIRMADO contra produção real em 2026-10-26
 *   (CNPJ 49100380000125) -- duas correções nesse dia: (1) é funcionalidade `Emitir`,
 *   não `Consultar` (SERPRO rejeitava com HTTP 400 "[EntradaIncorreta-ICGERENCIADOR-017]
 *   Esse serviço acionado não é uma funcionalidade do tipo CONSULTAR"); (2) `dados` da
 *   resposta é um ARRAY `[{cnpjCompleto, razaoSocial, pdf}]`, não um objeto com
 *   `detalhamento` -- não tem `numeroDocumento`/`codigoDeBarras`/`valor` estruturado
 *   nenhum, só o PDF em base64 (mesma limitação de CONSEXTRATO16).
 * - `PAGAMENTOS71`/`extrairPagamentos`: **NÃO confirmado** -- toda tentativa real contra
 *   o trial (3 CNPJs de demonstração diferentes testados) devolveu "Dados inválidos". O
 *   parser é a melhor inferência a partir da doc, mas o shape de sucesso nunca foi
 *   observado de verdade. Antes de confiar em produção, repetir o teste real (ver
 *   docs/SEGURANCA.md §3) e ajustar.
 * - `CONSDECREC15`/`extrairDeclaracaoERecibo` (Declaração + Recibo de entrega da
 *   apuração PGDAS-D): CONFIRMADO contra produção real em 2026-11-13 -- resposta é
 *   `{numeroDeclaracao, recibo:{nomeArquivo,pdf}, declaracao:{nomeArquivo,pdf}, maed?}`,
 *   exatamente a inferência original. Só é chamado quando
 *   `indiceDeclaracao.numeroDeclaracao` veio em CONSDECLARACAO13 -- competências
 *   sincronizadas ANTES dessa confirmação (sem numeroDeclaracao capturado) nunca
 *   recebem Declaração/Recibo retroativamente (upsert nunca reprocessa competência já
 *   existente).
 */
@Injectable()
export class SincronizarDasEmpresaUseCase {
  private readonly logger = new Logger(SincronizarDasEmpresaUseCase.name);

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
    private readonly gerarProvisaoDas: GerarProvisaoDasUseCase,
  ) {}

  async executar(empresaId: string, filtro?: FiltroCompetenciaSincronizacao): Promise<ResultadoSincronizacao> {
    const empresa = await this.empresasRepositorio.buscarPorId(empresaId);
    if (!empresa) {
      throw new ForbiddenException('Empresa não encontrada');
    }
    if (empresa.regimeTributario !== 'mei' && empresa.regimeTributario !== 'simples_nacional') {
      throw new BadRequestException('Módulo de DAS só se aplica a empresas MEI ou Simples Nacional ME/EPP');
    }

    const acesso = await this.verificarAcesso.possuiAcessoValido(empresaId);
    if (!acesso.valido) {
      throw new ForbiddenException(acesso.motivo ?? 'Empresa sem acesso válido ao SERPRO');
    }

    const planoId = await this.exigirAssinaturaAtiva.executar(empresaId);

    const competenciasNovas =
      empresa.regimeTributario === 'mei'
        ? await this.sincronizarMei(empresa, planoId, filtro)
        : await this.sincronizarSimplesNacional(empresa, planoId, filtro);

    const pagamentosAtualizados = await this.verificarPagamentos(empresa, planoId);

    // Passo final, roda em TODO sync (não só nas competências novas desta chamada) --
    // cobre tanto DAS recém-sincronizado quanto o histórico que já existia antes desta
    // feature (ou que ficou sem provisão porque a config ainda não existia na hora).
    // Idempotente via lancamentoProvisaoId, então reprocessar o que já tem lançamento é
    // barato (um SELECT a mais por empresa). `pendentesSemConfiguracao` avisa o frontend
    // pra mostrar o aviso de "configure as contas" em vez de falhar em silêncio.
    const pendentesSemConfiguracao = await this.gerarProvisoesPendentes(empresa);

    return { competenciasNovas, pagamentosAtualizados, pendentesSemConfiguracao };
  }

  private async gerarProvisoesPendentes(empresa: Empresa): Promise<number> {
    const regime = empresa.regimeTributario as RegimeDas;
    const itens = await this.dasRepositorio.listarPorEmpresa(empresa.id, regime);
    let pendentesSemConfiguracao = 0;
    for (const item of itens) {
      const resultado = await this.gerarProvisaoDas.executar(empresa.id, item);
      if (!resultado.gerado && resultado.motivo === 'sem-configuracao') pendentesSemConfiguracao++;
    }
    return pendentesSemConfiguracao;
  }

  private async sincronizarMei(empresa: Empresa, planoId: string | null, filtro?: FiltroCompetenciaSincronizacao): Promise<number> {
    const existentes = new Set((await this.dasRepositorio.listarPorEmpresa(empresa.id, 'mei')).map((item) => item.competencia));

    let novas = 0;
    for (const competencia of this.competenciasParaSincronizar(filtro)) {
      if (existentes.has(competencia)) continue;

      const resposta = await this.chamarServico(empresa, planoId, {
        idSistema: ID_SISTEMA_PGMEI,
        idServico: ID_SERVICO_GERAR_DAS_PDF_MEI,
        dados: JSON.stringify({ periodoApuracao: competenciaParaAAAAMM(competencia) }),
        custoOperacao: CUSTO_MEI,
        motivo: `Sincronizar DAS MEI -- competência ${competencia}`,
        // GERARDASPDF21 é funcionalidade Emitir, não Consultar (confirmado contra produção
        // em 2026-10-26: sem isso o SERPRO rejeita com HTTP 400
        // "[EntradaIncorreta-ICGERENCIADOR-017] Esse serviço acionado não é uma
        // funcionalidade do tipo CONSULTAR"). Mesmo ajuste que GERARDAS12 (Simples
        // Nacional) já tinha em gerar-segunda-via-das.usecase.ts.
        funcionalidade: 'Emitir',
      });
      if (!resposta.sucesso) continue; // já estornado/registrado dentro de chamarServico; segue tentando os outros meses.

      const dasGerado = this.extrairDasMei(resposta.corpo, competencia);
      if (!dasGerado) {
        // Confirmado contra produção em 2026-10-26: SERPRO pode responder sucesso sem PDF
        // quando o PA já foi pago ([Aviso-PGMEI-23018], "Já foi efetuado pagamento para
        // este PA. Não será gerado DAS"). Sem gravar isso, toda sincronização futura
        // tentaria de novo e cobraria crédito de novo pela mesma competência resolvida.
        if (this.indicaPagamentoJaEfetuado(resposta.corpo)) {
          await this.dasRepositorio.upsertMei({
            empresaId: empresa.id,
            competencia,
            numeroDocumento: null,
            codigoBarras: null,
            valor: null,
            vencimento: vencimentoPadrao(competencia),
            pdfStorageRef: null,
            dasPago: true,
          });
          novas++;
        }
        continue;
      }

      const pdfStorageRef = dasGerado.pdfBase64 ? await this.storage.armazenar(empresa.id, competencia, dasGerado.pdfBase64) : null;

      await this.dasRepositorio.upsertMei({
        empresaId: empresa.id,
        competencia,
        numeroDocumento: dasGerado.numeroDocumento,
        codigoBarras: dasGerado.codigoBarras,
        valor: dasGerado.valor,
        vencimento: dasGerado.vencimento,
        pdfStorageRef,
        dasPago: false,
      });
      novas++;
    }
    return novas;
  }

  /** `[Aviso-PGMEI-23018]` -- confirmado contra produção (texto: "Já foi efetuado pagamento para este PA. Não será gerado DAS"). */
  private indicaPagamentoJaEfetuado(corpo: unknown): boolean {
    const mensagens = (corpo as { mensagens?: Array<{ codigo?: string }> } | null)?.mensagens ?? [];
    return mensagens.some((m) => m.codigo === '[Aviso-PGMEI-23018]');
  }

  private async sincronizarSimplesNacional(
    empresa: Empresa,
    planoId: string | null,
    filtro?: FiltroCompetenciaSincronizacao,
  ): Promise<number> {
    const respostaDeclaracoes = await this.chamarServico(empresa, planoId, {
      idSistema: ID_SISTEMA_PGDASD,
      idServico: ID_SERVICO_CONSULTAR_DECLARACOES,
      dados: JSON.stringify({ anoCalendario: String(new Date().getFullYear()) }),
      custoOperacao: CUSTO_SIMPLES_NACIONAL,
      motivo: 'Sincronizar DAS Simples Nacional -- consultar declarações transmitidas',
    });
    if (!respostaDeclaracoes.sucesso) return 0;

    const declaracoesNoIntervalo = this.filtrarPorIntervalo(this.extrairDeclaracoes(respostaDeclaracoes.corpo), filtro);
    const existentes = new Set(
      (await this.dasRepositorio.listarPorEmpresa(empresa.id, 'simples_nacional')).map((item) => item.competencia),
    );

    let novas = 0;
    for (const declaracao of declaracoesNoIntervalo) {
      if (existentes.has(declaracao.competencia)) continue;

      const respostaExtrato = await this.chamarServico(empresa, planoId, {
        idSistema: ID_SISTEMA_PGDASD,
        idServico: ID_SERVICO_CONSULTAR_EXTRATO,
        dados: JSON.stringify({ numeroDas: declaracao.numeroDas }),
        custoOperacao: CUSTO_SIMPLES_NACIONAL,
        motivo: `Sincronizar DAS Simples Nacional -- extrato ${declaracao.numeroDas}`,
      });
      if (!respostaExtrato.sucesso) continue;

      const extrato = await this.extrairExtrato(respostaExtrato.corpo);
      if (!extrato) continue;

      const pdfStorageRef = extrato.pdfBase64
        ? await this.storage.armazenar(empresa.id, declaracao.competencia, extrato.pdfBase64)
        : null;

      // Declaração (Programa Gerador do DAS -- Declaratório) e Recibo (Recibo de
      // Entrega da Apuração no PGDAS-D) vêm da MESMA chamada CONSDECREC15 -- só dá pra
      // buscar com numeroDeclaracao (nunca visto preenchido no trial -- ver comentário
      // de classe). Melhor esforço, nunca derruba o sync da competência por causa dele.
      let declaracaoStorageRef: string | null = null;
      let reciboStorageRef: string | null = null;
      if (declaracao.numeroDeclaracao) {
        const respostaDeclaracaoRecibo = await this.chamarServico(empresa, planoId, {
          idSistema: ID_SISTEMA_PGDASD,
          idServico: ID_SERVICO_CONSULTAR_RECIBO,
          dados: JSON.stringify({ numeroDeclaracao: declaracao.numeroDeclaracao }),
          custoOperacao: CUSTO_SIMPLES_NACIONAL,
          motivo: `Sincronizar DAS Simples Nacional -- declaração/recibo ${declaracao.numeroDeclaracao}`,
        });
        if (respostaDeclaracaoRecibo.sucesso) {
          const { declaracaoPdfBase64, reciboPdfBase64 } = this.extrairDeclaracaoERecibo(respostaDeclaracaoRecibo.corpo);
          declaracaoStorageRef = declaracaoPdfBase64
            ? await this.storage.armazenar(empresa.id, declaracao.competencia, declaracaoPdfBase64)
            : null;
          reciboStorageRef = reciboPdfBase64
            ? await this.storage.armazenar(empresa.id, declaracao.competencia, reciboPdfBase64)
            : null;
        }
      }

      await this.dasRepositorio.upsertSimplesNacional({
        empresaId: empresa.id,
        competencia: declaracao.competencia,
        numeroDas: declaracao.numeroDas,
        // Extraído do texto do PDF (confirmado contra produção) -- cai pra null/regra
        // padrão se o PDF não tiver o formato esperado (ex: situação sem DAS gerado).
        valorDas: extrato.valorDas,
        vencimento: extrato.vencimento ?? vencimentoPadrao(declaracao.competencia),
        pdfStorageRef,
        numeroDeclaracao: declaracao.numeroDeclaracao,
        declaracaoStorageRef,
        reciboStorageRef,
        // CONSDECLARACAO13 já informa isso direto (indiceDas.dasPago) -- confirmado
        // contra o trial, sem precisar de PAGTOWEB pra Simples Nacional.
        dasPago: declaracao.dasPago,
      });
      novas++;
    }
    return novas;
  }

  /** Só MEI -- Simples Nacional já recebe `dasPago` direto de CONSDECLARACAO13 (ver sincronizarSimplesNacional). */
  private async verificarPagamentos(empresa: Empresa, planoId: string | null): Promise<number> {
    if (empresa.regimeTributario !== 'mei') return 0;
    const regime: RegimeDas = 'mei';
    const pendentes = await this.dasRepositorio.listarPendentesComNumeroDocumento(empresa.id, regime);
    if (pendentes.length === 0) return 0;

    const resposta = await this.chamarServico(empresa, planoId, {
      idSistema: ID_SISTEMA_PAGTOWEB,
      idServico: ID_SERVICO_CONSULTAR_PAGAMENTOS,
      dados: JSON.stringify({
        numeroDocumentoLista: pendentes.map((item) => item.numeroDocumento),
        tamanhoDaPagina: 100,
        primeiroDaPagina: 0,
      }),
      custoOperacao: CUSTO_PAGAMENTO,
      motivo: `Verificar pagamento de ${pendentes.length} DAS pendente(s)`,
    });
    if (!resposta.sucesso) return 0;

    const pagos = this.extrairPagamentos(resposta.corpo);
    let atualizados = 0;
    for (const item of pendentes) {
      const pagamento = pagos.find((p) => p.numeroDocumento === item.numeroDocumento);
      if (!pagamento) continue;
      await this.dasRepositorio.marcarComoPago(item.id, regime, pagamento.dataArrecadacao);
      atualizados++;
    }
    return atualizados;
  }

  /** Sem filtro = janela fixa de hoje (cron e chamada manual sem intervalo escolhido); com filtro = intervalo exato do usuário. */
  private competenciasParaSincronizar(filtro?: FiltroCompetenciaSincronizacao): string[] {
    if (filtro?.competenciaInicio && filtro?.competenciaFim) {
      return competenciasNoIntervalo(filtro.competenciaInicio, filtro.competenciaFim);
    }
    return this.ultimasCompetencias();
  }

  /** Só filtra quando o usuário escolheu intervalo -- sem filtro, mantém TODAS as declarações retornadas (comportamento atual). */
  private filtrarPorIntervalo<T extends { competencia: string }>(itens: T[], filtro?: FiltroCompetenciaSincronizacao): T[] {
    if (!filtro?.competenciaInicio || !filtro?.competenciaFim) return itens;
    const validas = new Set(competenciasNoIntervalo(filtro.competenciaInicio, filtro.competenciaFim));
    return itens.filter((item) => validas.has(item.competencia));
  }

  private ultimasCompetencias(): string[] {
    return janelaPadraoCompetencias(MESES_JANELA_SINCRONIZACAO);
  }

  /** Saga completa (cota incluída -> débito -> chamada -> estorno-se-falhar -> log) -- reusada por toda chamada SERPRO deste usecase. */
  private async chamarServico(
    empresa: Empresa,
    planoId: string | null,
    params: {
      idSistema: string;
      idServico: string;
      dados: string;
      custoOperacao: string;
      motivo: string;
      funcionalidade?: FuncionalidadeSerpro;
    },
  ): Promise<{ sucesso: boolean; corpo: unknown }> {
    // Dentro da cota incluída no plano (ex: "1 PGDASD/mês"), a consulta não debita do pool
    // fungível de créditos -- fora dela, segue o fluxo normal de débito/estorno.
    const dentroDaCota = await this.verificarCotaIncluida.executar(empresa.id, planoId, params.idSistema);
    if (!dentroDaCota) {
      try {
        await this.debitarCreditos.executar(empresa.contadorId, empresa.id, params.custoOperacao, params.motivo);
      } catch (erro) {
        if (erro instanceof SaldoInsuficienteError) {
          throw new ForbiddenException('Saldo de créditos insuficiente pra consultar o SERPRO');
        }
        throw erro;
      }
    }

    let sucesso = false;
    let codigoErro: string | null = null;
    let corpo: unknown = null;

    try {
      const resposta = await this.gateway.consultar({
        idSistema: params.idSistema,
        idServico: params.idServico,
        contribuinteCnpj: empresa.cnpj,
        empresaId: empresa.id,
        modoAcessoSerpro: empresa.modoAcessoSerpro,
        dados: params.dados,
        funcionalidade: params.funcionalidade,
      });
      sucesso = resposta.sucesso;
      corpo = resposta.corpo;
      if (!sucesso) codigoErro = `HTTP_${resposta.statusHttp}`;
    } catch (erro) {
      // Antes só gravava 'ERRO_COMUNICACAO' em consultas_serpro sem logar nada -- toda
      // falha de auth/certificado/rede virava um buraco negro (confirmado em produção
      // 2026-12-20: sync não gastava crédito nem mostrava erro nenhum, só esse código
      // genérico na auditoria). Mensagem vai pro log do servidor, nunca pro cliente.
      codigoErro = 'ERRO_COMUNICACAO';
      this.logger.error(`Falha ao chamar SERPRO (${params.idSistema}/${params.idServico}): ${(erro as Error).message}`);
    }

    if (!sucesso && !dentroDaCota) {
      await this.estornarCreditos.executar(
        empresa.contadorId,
        empresa.id,
        custoDaOperacao(params.custoOperacao),
        `${params.motivo} falhou (${codigoErro})`,
      );
    }

    await this.consultasRepositorio.registrar({
      contadorId: empresa.contadorId,
      empresaId: empresa.id,
      idSistema: params.idSistema,
      idServico: params.idServico,
      sucesso,
      codigoErro,
      creditosConsumidos: sucesso && !dentroDaCota ? custoDaOperacao(params.custoOperacao) : 0,
    });

    return { sucesso, corpo };
  }

  /**
   * `corpo.dados` é string com JSON aninhado contendo um ARRAY `[{cnpjCompleto,
   * razaoSocial, pdf}]` (CONFIRMADO contra produção real em 2026-10-26) -- sem
   * `numeroDocumento`/`codigoDeBarras`/`valor` estruturado nenhum, só o PDF em base64
   * (mesma limitação de CONSEXTRATO16/Simples Nacional).
   */
  private extrairDasMei(
    corpo: unknown,
    competencia: string,
  ): { pdfBase64: string | null; numeroDocumento: string | null; codigoBarras: string | null; valor: number | null; vencimento: string } | null {
    try {
      const corpoObj = corpo as { dados?: string };
      if (!corpoObj?.dados) return null;
      const parsed = JSON.parse(corpoObj.dados) as Array<{ cnpjCompleto?: string; razaoSocial?: string; pdf?: string }>;
      const item = Array.isArray(parsed) ? parsed[0] : undefined;
      if (!item?.pdf) return null;
      return {
        pdfBase64: item.pdf,
        numeroDocumento: null,
        codigoBarras: null,
        valor: null,
        vencimento: vencimentoPadrao(competencia),
      };
    } catch {
      return null;
    }
  }

  /**
   * CONFIRMADO contra o ambiente trial real (CNPJ 00000000000000, anoCalendario
   * ignorado pelo cenário de demonstração -- sempre devolve 2018): a resposta é
   * `{anocalendario, periodos:[{periodoApuracao:201801, operacoes:[{tipoOperacao,
   * indiceDeclaracao:{numeroDeclaracao,...}|null, indiceDas:{numeroDas,
   * datahoraEmissaoDas,dasPago}|null}]}]}` -- NÃO tem valor/vencimento estruturado em
   * lugar nenhum. Cada período pode ter mais de uma operação "Geração de DAS"
   * (retificação gera um DAS novo) -- pega a última da lista (mais recente).
   */
  private extrairDeclaracoes(
    corpo: unknown,
  ): Array<{ competencia: string; numeroDas: string; dasPago: boolean; numeroDeclaracao: string | null }> {
    try {
      const corpoObj = corpo as { dados?: string };
      if (!corpoObj?.dados) return [];
      const parsed = JSON.parse(corpoObj.dados) as {
        periodos?: Array<{
          periodoApuracao: number;
          operacoes: Array<{
            tipoOperacao: string;
            indiceDeclaracao: { numeroDeclaracao: string } | null;
            indiceDas: { numeroDas: string; dasPago: boolean } | null;
          }>;
        }>;
      };
      const resultado: Array<{ competencia: string; numeroDas: string; dasPago: boolean; numeroDeclaracao: string | null }> = [];
      for (const periodo of parsed.periodos ?? []) {
        const geracoesDas = periodo.operacoes.filter((op) => op.indiceDas !== null);
        const maisRecente = geracoesDas[geracoesDas.length - 1];
        if (!maisRecente?.indiceDas) continue;

        const transmissoes = periodo.operacoes.filter((op) => op.indiceDeclaracao !== null);
        const transmissaoMaisRecente = transmissoes[transmissoes.length - 1];

        resultado.push({
          competencia: this.aaaammParaCompetencia(String(periodo.periodoApuracao)),
          numeroDas: maisRecente.indiceDas.numeroDas,
          dasPago: maisRecente.indiceDas.dasPago,
          numeroDeclaracao: transmissaoMaisRecente?.indiceDeclaracao?.numeroDeclaracao ?? null,
        });
      }
      return resultado;
    } catch {
      return [];
    }
  }

  /**
   * CONFIRMADO contra o ambiente trial real: a resposta é
   * `{numeroDas, extrato:{nomeArquivo, pdf}}` -- SEM valor/vencimento estruturado (só o
   * PDF em base64, que tem o valor impresso visualmente).
   */
  private async extrairExtrato(corpo: unknown): Promise<{ pdfBase64: string | null; vencimento: string | null; valorDas: number | null } | null> {
    try {
      const corpoObj = corpo as { dados?: string };
      if (!corpoObj?.dados) return null;
      const parsed = JSON.parse(corpoObj.dados) as { extrato?: { pdf?: string } };
      if (!parsed.extrato) return null;
      const pdfBase64 = parsed.extrato.pdf ?? null;

      const { vencimento, valorDas } = pdfBase64 ? await this.extrairVencimentoEValorDoPdf(pdfBase64) : { vencimento: null, valorDas: null };

      return { pdfBase64, vencimento, valorDas };
    } catch {
      return null;
    }
  }

  /**
   * CONFIRMADO contra produção real em 2026-11-13 (log temporário de chaves, nunca de
   * conteúdo -- ver docs/SEGURANCA.md §3): resposta é `{numeroDeclaracao,
   * recibo:{nomeArquivo,pdf}, declaracao:{nomeArquivo,pdf}, maed?}`. Mesmo assim mantém
   * `?? null` em cada campo -- melhor esforço, nunca derruba o sync se um dos dois vier
   * ausente numa chamada específica (caso real já visto: recibo veio, declaração não,
   * pra uma mesma competência -- causa ainda não identificada, pode ser particularidade
   * daquela declaração específica no SERPRO).
   */
  private extrairDeclaracaoERecibo(corpo: unknown): { declaracaoPdfBase64: string | null; reciboPdfBase64: string | null } {
    try {
      const corpoObj = corpo as { dados?: string };
      if (!corpoObj?.dados) return { declaracaoPdfBase64: null, reciboPdfBase64: null };
      const parsed = JSON.parse(corpoObj.dados) as { declaracao?: { pdf?: string }; recibo?: { pdf?: string } };
      return {
        declaracaoPdfBase64: parsed.declaracao?.pdf ?? null,
        reciboPdfBase64: parsed.recibo?.pdf ?? null,
      };
    } catch {
      return { declaracaoPdfBase64: null, reciboPdfBase64: null };
    }
  }

  /**
   * O "Extrato do Simples Nacional" (CONSEXTRATO16) tem vencimento/valor reais impressos
   * no próprio texto do PDF (seção 6, "Informações sobre DAS Gerado") -- confirmado
   * contra o SERPRO de produção em 2026-10-21, diferente do que o trial fazia parecer
   * (lá o JSON nunca tinha esse dado estruturado). Melhor esforço: se o layout mudar ou o
   * PDF vier diferente (ex: MEI, ou uma situação sem DAS gerado), devolve null em vez de
   * quebrar o sync inteiro -- vencimentoPadrao()/null continuam cobrindo esse caso.
   */
  private async extrairVencimentoEValorDoPdf(pdfBase64: string): Promise<{ vencimento: string | null; valorDas: number | null }> {
    try {
      const dados = new Uint8Array(Buffer.from(pdfBase64, 'base64'));
      const documento = await pdfjsLib.getDocument({ data: dados }).promise;
      let texto = '';
      for (let pagina = 1; pagina <= documento.numPages; pagina++) {
        const pageData = await documento.getPage(pagina);
        const conteudo = await pageData.getTextContent();
        texto += conteudo.items.map((item) => ('str' in item ? item.str : '')).join('');
      }
      await documento.destroy();

      const matchVencimento = texto.match(/Data de Vencimento:\s*\n?\s*(\d{2})\/(\d{2})\/(\d{4})/);
      const vencimento = matchVencimento ? `${matchVencimento[3]}-${matchVencimento[2]}-${matchVencimento[1]}` : null;

      // Formato de moeda BR preciso (não [\d.,]+ genérico) -- evita engolir o número do
      // próximo título ("...Total 1.266,636.1) Discriminação..." sem isso).
      const VALOR_BR = String.raw`\d{1,3}(?:\.\d{3})*,\d{2}`;
      const matchValor = texto.match(
        new RegExp(`Principal\\s*${VALOR_BR}\\s*Multa\\s*${VALOR_BR}\\s*Juros\\s*${VALOR_BR}\\s*Total\\s*(${VALOR_BR})`),
      );
      const valorDas = matchValor ? Number(matchValor[1].replace(/\./g, '').replace(',', '.')) : null;

      return { vencimento, valorDas: valorDas !== null && !Number.isNaN(valorDas) ? valorDas : null };
    } catch (erro) {
      this.logger.warn(`Falha ao extrair vencimento/valor do PDF do extrato: ${(erro as Error).message}`);
      return { vencimento: null, valorDas: null };
    }
  }

  private extrairPagamentos(corpo: unknown): Array<{ numeroDocumento: string; dataArrecadacao: string }> {
    try {
      const corpoObj = corpo as { dados?: string };
      if (!corpoObj?.dados) return [];
      const parsed = JSON.parse(corpoObj.dados) as {
        documentosArrecadacao?: Array<{ numeroDocumento?: string; dataArrecadacaoTributo?: string }>;
      };
      return (parsed.documentosArrecadacao ?? [])
        .filter((d) => d.numeroDocumento)
        .map((d) => ({
          numeroDocumento: d.numeroDocumento as string,
          dataArrecadacao: d.dataArrecadacaoTributo ?? new Date().toISOString(),
        }));
    } catch {
      return [];
    }
  }

  private aaaammParaCompetencia(aaaamm: string): string {
    if (aaaamm.length !== 6) return new Date().toISOString().slice(0, 10);
    return `${aaaamm.slice(0, 4)}-${aaaamm.slice(4, 6)}-01`;
  }
}
