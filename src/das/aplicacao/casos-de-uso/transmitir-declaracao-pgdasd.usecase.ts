import { BadRequestException, ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { CalcularApuracaoSimplesUseCase, GrupoQualificacaoReceita, ResultadoApuracaoSimples } from '../../../apuracao-simples/aplicacao/casos-de-uso/calcular-apuracao-simples.usecase';
import { CalcularFatorRUseCase } from '../../../apuracao-simples/aplicacao/casos-de-uso/calcular-fator-r.usecase';
import { CATALOGO_ATIVIDADES_SERVICO, ChaveAtividadeServico, AnexoSimplesNacional } from '../../../apuracao-simples/dominio/catalogo-anexos-simples';
import { CODIGO_TRIBUTO_PGDASD } from '../../../apuracao-simples/dominio/categorizar-tributacao-item';
import { EMPRESAS_REPOSITORIO, Empresa, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { VERIFICAR_ACESSO_SERPRO, VerificarAcessoSerproPort } from '../../../serpro/aplicacao/portas/verificar-acesso-serpro.port';
import { ExigirAssinaturaAtivaUseCase } from '../../../assinaturas/aplicacao/casos-de-uso/exigir-assinatura-ativa.usecase';
import { competenciaParaAAAAMM } from '../../dominio/das';
import { AnexoNaoSuportadoPgdasdError, resolverIdAtividadeComercioIndustria, resolverIdAtividadeServico } from '../../dominio/id-atividade-pgdasd';
import { ufPorCodigoMunicipio } from '../../dominio/uf-por-codigo-municipio';
import { DAS_REPOSITORIO, DasRepositorioPort } from '../portas/das-repositorio.port';
import { ChamarServicoSerproComCreditoService } from './chamar-servico-serpro-com-credito.service';
import { GerarSegundaViaDasUseCase } from './gerar-segunda-via-das.usecase';

const ID_SISTEMA_PGDASD = 'PGDASD';
const ID_SERVICO_TRANSMITIR_DECLARACAO = 'TRANSDECLARACAO11';
const CUSTO_SIMPLES_NACIONAL = 'PGDAS';

export interface ResultadoTransmissaoPgdasd {
  competencia: string;
  numeroDeclaracao: string | null;
  transmitido: boolean;
  dasGerado: boolean;
  dasId: string | null;
  url: string | null;
  expiraEmSegundos: number | null;
  motivoFalhaDas: string | null;
}

/**
 * TRANSDECLARACAO11 (PGDASD, funcionalidade `Declarar`) -- NUNCA testado contra o SERPRO
 * até a escrita deste usecase (2026-11-14). Payload reconstruído via fragmentos indexados
 * da doc oficial -- toda chamada real PRECISA passar primeiro pelo ambiente trial (CNPJ
 * `00000000000000`) antes de confiar nisto contra uma empresa de cliente de verdade.
 * Mesma disciplina já aplicada em `GERARDAS12`/`GERARDASPDF21` (doc oficial errou
 * campo/formato nos dois -- esperado que erre aqui também).
 *
 * Fase 1 (2026-12-05, ver plano PGDAS-D): ICMS-ST/monofásico e PIS/COFINS-ST/monofásico
 * já saem com `qualificacoesTributarias` real no payload (antes PIS/COFINS bloqueava a
 * transmissão, ICMS ia sem qualificação nenhuma) -- ver `adicionarAtividadesComercioIndustria`/
 * `adicionarAtividadeServico` e `CalcularApuracaoSimplesUseCase.gruposQualificacao*`. Anexo
 * V desbloqueado (não tinha base real pro bloqueio, ver `id-atividade-pgdasd.ts`). FS12
 * (`folhasSalario`) incluído quando obrigatório (PA >= 11/2026, ou serviço sujeito a Fator
 * R), fonte eSocial com fallback de conta flagada (`CalcularFatorRUseCase.obterFolhaPorMes`).
 *
 * Fase 2 (2026-12-05): NFS-e (`notas-servico`, direcao=saida/status=aprovada) agora é fonte
 * automática de receita de serviço -- fallback manual (`receitas_mensais_historico`) só
 * quando não há nota eletrônica aprovada no mês. `codigoOutroMunicipio` real (derivado de
 * `cLocPrestacao` da nota, ou digitado manualmente) -- ver `CalcularApuracaoSimplesUseCase`.
 * Ainda fora de escopo: regime de caixa (sempre 0, tende a ficar obsoleto com a Reforma a
 * partir de 2027).
 */
@Injectable()
export class TransmitirDeclaracaoPgdasdUseCase {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(VERIFICAR_ACESSO_SERPRO) private readonly verificarAcesso: VerificarAcessoSerproPort,
    @Inject(DAS_REPOSITORIO) private readonly dasRepositorio: DasRepositorioPort,
    private readonly exigirAssinaturaAtiva: ExigirAssinaturaAtivaUseCase,
    private readonly calcularApuracaoSimples: CalcularApuracaoSimplesUseCase,
    private readonly calcularFatorR: CalcularFatorRUseCase,
    private readonly chamarServico: ChamarServicoSerproComCreditoService,
    private readonly gerarSegundaVia: GerarSegundaViaDasUseCase,
  ) {}

  async executar(
    empresaId: string,
    competencia: string,
    chaveAtividadeServico?: ChaveAtividadeServico,
    dataConsolidacaoIso?: string,
  ): Promise<ResultadoTransmissaoPgdasd> {
    const empresa = await this.empresasRepositorio.buscarPorId(empresaId);
    if (!empresa) throw new ForbiddenException('Empresa não encontrada');
    if (empresa.regimeTributario !== 'simples_nacional') {
      throw new BadRequestException('Transmissão de declaração só se aplica a empresas do Simples Nacional ME/EPP');
    }

    const acesso = await this.verificarAcesso.possuiAcessoValido(empresaId);
    if (!acesso.valido) throw new ForbiddenException(acesso.motivo ?? 'Empresa sem acesso válido ao SERPRO');

    const existentes = await this.dasRepositorio.listarPorEmpresa(empresaId, 'simples_nacional');
    if (existentes.some((item) => item.competencia === competencia)) {
      throw new BadRequestException(
        'Já existe declaração/DAS sincronizado pra esta competência -- esta ação não suporta retificação, lance manualmente no Portal do Simples Nacional se precisar corrigir.',
      );
    }

    const planoId = await this.exigirAssinaturaAtiva.executar(empresaId);

    const apuracao = await this.calcularApuracaoSimples.executar(empresaId, competencia, chaveAtividadeServico);
    const dados = await this.montarPayload(empresa, competencia, apuracao, chaveAtividadeServico);

    const resposta = await this.chamarServico.executar(empresa, planoId, {
      idSistema: ID_SISTEMA_PGDASD,
      idServico: ID_SERVICO_TRANSMITIR_DECLARACAO,
      dados: JSON.stringify(dados),
      custoOperacao: CUSTO_SIMPLES_NACIONAL,
      motivo: `Transmitir declaração PGDAS-D -- competência ${competencia}`,
      funcionalidade: 'Declarar',
    });

    if (!resposta.sucesso) {
      throw new BadRequestException('SERPRO rejeitou a transmissão da declaração -- confira os dados apurados e tente novamente');
    }

    const numeroDeclaracao = this.extrairNumeroDeclaracao(resposta.corpo);

    const dasCriado = await this.dasRepositorio.upsertSimplesNacional({
      empresaId,
      competencia,
      numeroDas: numeroDeclaracao ?? `TRANSMITIDO-${competenciaParaAAAAMM(competencia)}`,
      valorDas: apuracao.dasTotalCalculado,
      vencimento: this.calcularVencimento(competencia),
      pdfStorageRef: null,
      dasPago: false,
      numeroDeclaracao,
      reciboStorageRef: null,
      declaracaoStorageRef: null,
    });

    try {
      // Este usecase só atua sobre empresa simples_nacional (upsertSimplesNacional acima)
      // -- GerarSegundaViaDasUseCase sempre devolve tipo='pdf' nesse regime, nunca
      // 'codigo_barras' (exclusivo de MEI).
      const segundaVia = await this.gerarSegundaVia.executar(empresaId, dasCriado.id, dataConsolidacaoIso);
      if (segundaVia.tipo !== 'pdf') {
        throw new Error(`GerarSegundaViaDasUseCase devolveu tipo inesperado '${segundaVia.tipo}' pra empresa simples_nacional`);
      }
      return {
        competencia,
        numeroDeclaracao,
        transmitido: true,
        dasGerado: true,
        dasId: dasCriado.id,
        url: segundaVia.url,
        expiraEmSegundos: segundaVia.expiraEmSegundos,
        motivoFalhaDas: null,
      };
    } catch (erro) {
      // A declaração JÁ foi transmitida de verdade nesse ponto -- nunca escondido como
      // falha total. Gerar o DAS pode ser repetido depois via POST .../segunda-via.
      return {
        competencia,
        numeroDeclaracao,
        transmitido: true,
        dasGerado: false,
        dasId: dasCriado.id,
        url: null,
        expiraEmSegundos: null,
        motivoFalhaDas: (erro as Error).message,
      };
    }
  }

  private calcularVencimento(competencia: string): string {
    const [ano, mes] = competencia.split('-').map(Number);
    return new Date(ano, mes, 20).toISOString().slice(0, 10);
  }

  private extrairNumeroDeclaracao(corpo: unknown): string | null {
    try {
      const corpoObj = corpo as { dados?: string };
      if (!corpoObj?.dados) return null;
      const parsed = JSON.parse(corpoObj.dados) as { numeroDeclaracao?: string };
      return parsed.numeroDeclaracao ?? null;
    } catch {
      return null;
    }
  }

  /**
   * Payload reconstruído da doc oficial (ver comentário de classe). `tipoDeclaracao`/
   * `indicadorComparacao` são confiança baixa/média -- primeiro alvo a confirmar contra
   * o trial. `folhasSalario` só entra quando obrigatório (ver `precisaFolhaSalario`).
   */
  private async montarPayload(
    empresa: Empresa,
    competencia: string,
    apuracao: ResultadoApuracaoSimples,
    chaveAtividadeServico: ChaveAtividadeServico | undefined,
  ): Promise<Record<string, unknown>> {
    const atividades: Array<{ idAtividade: number; valorAtividade: number; receitasAtividade: unknown[] }> = [];

    this.adicionarAtividadesComercioIndustria(atividades, apuracao.comercioIndustria.anexo, apuracao.gruposQualificacaoComercioIndustria);

    if (apuracao.servico) {
      if (!chaveAtividadeServico) {
        throw new BadRequestException('Há receita de serviço no mês -- informe a atividade de serviço pra transmitir a declaração.');
      }
      this.adicionarAtividadeServico(atividades, apuracao.servico.anexo, apuracao.gruposQualificacaoServico, chaveAtividadeServico);
    }

    if (atividades.length === 0) {
      throw new BadRequestException('Não há receita apurada pra esta competência -- nada a transmitir.');
    }

    const receitaTotal = atividades.reduce((acc, a) => acc + a.valorAtividade, 0);

    const declaracao: Record<string, unknown> = {
      tipoDeclaracao: 1,
      receitaPaCompetenciaInterno: receitaTotal,
      receitaPaCompetenciaExterno: 0,
      receitaPaCaixaInterno: 0,
      receitaPaCaixaExterno: 0,
      // RBT12 mês a mês -- confirmado contra o cenário oficial (cenarios_trial/cenarios_pgdasd):
      // campo obrigatório, achado faltando ao testar contra o trial (2026-12-05). Este sistema
      // não distingue mercado interno/externo (sem exportação rastreada), por isso valorExterno
      // sempre 0 -- mesmo princípio de receitaPaCompetenciaExterno acima.
      receitasBrutasAnteriores: apuracao.rbt12.meses.map((mes) => ({
        pa: Number(competenciaParaAAAAMM(mes.competencia)),
        valorInterno: mes.comercioIndustria + mes.servico,
        valorExterno: 0,
      })),
      estabelecimentos: [{ cnpjCompleto: empresa.cnpj, atividades }],
    };

    if (this.precisaFolhaSalario(competencia, chaveAtividadeServico)) {
      const folha = await this.calcularFatorR.obterFolhaPorMes(empresa.id, competencia);
      declaracao.folhasSalario = folha.map((f) => ({ pa: Number(f.pa), valor: f.valor }));
    }

    return {
      cnpjCompleto: empresa.cnpj,
      pa: Number(competenciaParaAAAAMM(competencia)),
      indicadorTransmissao: true,
      indicadorComparacao: false,
      declaracao,
    };
  }

  /**
   * `folhasSalario` (FS12) é obrigatório no payload a partir do PA 11/2026, pra TODOS os
   * anexos -- regra transitória da Reforma Tributária, vigente agora (confirmado contra a
   * doc oficial, 2026-12-05). Fora dessa janela, só é obrigatório quando a atividade de
   * serviço é sujeita a Fator R (decide III vs V).
   */
  private precisaFolhaSalario(competencia: string, chaveAtividadeServico: ChaveAtividadeServico | undefined): boolean {
    const paNumero = Number(competenciaParaAAAAMM(competencia));
    if (paNumero >= 202611) return true;
    return !!chaveAtividadeServico && CATALOGO_ATIVIDADES_SERVICO[chaveAtividadeServico]?.sujeitoFatorR === true;
  }

  /**
   * Agrupa por `idAtividade` (só depende de ICMS-ST/monofásico -- a tabela oficial não
   * distingue PIS/COFINS no idAtividade de comércio/indústria, código fica sempre 1/2 ou
   * 4/5). Cada grupo de qualificação vira 1 entrada em `receitasAtividade[]` dentro do
   * `idAtividade` certo -- é aí que PIS/COFINS-ST/monofásico aparece de verdade.
   */
  private adicionarAtividadesComercioIndustria(
    atividades: Array<{ idAtividade: number; valorAtividade: number; receitasAtividade: unknown[] }>,
    anexo: AnexoSimplesNacional,
    grupos: GrupoQualificacaoReceita[],
  ): void {
    const porIdAtividade = new Map<number, { valorAtividade: number; receitasAtividade: unknown[] }>();

    for (const grupo of grupos) {
      if (grupo.valor <= 0) continue;
      const temIcmsStOuMonofasico = grupo.qualificacoes.some((q) => q.codigoTributo === CODIGO_TRIBUTO_PGDASD.ICMS);
      const idAtividade = resolverIdAtividadeComercioIndustria(anexo, temIcmsStOuMonofasico);
      const entrada = porIdAtividade.get(idAtividade) ?? { valorAtividade: 0, receitasAtividade: [] };
      entrada.valorAtividade += grupo.valor;
      entrada.receitasAtividade.push({ valor: grupo.valor, isencoes: [], reducoes: [], qualificacoesTributarias: grupo.qualificacoes, exigibilidadesSuspensas: [] });
      porIdAtividade.set(idAtividade, entrada);
    }

    for (const [idAtividade, dados] of porIdAtividade) {
      atividades.push({ idAtividade, ...dados });
    }
  }

  /**
   * Serviço -- `idAtividade` DEPENDE de issRetidoNaFonte/issDevidoAOutroMunicipio (ver
   * `resolverIdAtividadeServico`), que agora vêm por GRUPO (nota eletrônica pode ter uma
   * mistura de retenção/município dentro da mesma competência, Fase 2 do plano PGDAS-D,
   * 2026-12-05) -- diferente de comércio/indústria, onde o idAtividade só depende do
   * ICMS-ST/monofásico. Por isso agrupa por idAtividade calculado, mesmo padrão de
   * `adicionarAtividadesComercioIndustria`, em vez de um idAtividade único pra atividade toda.
   */
  private adicionarAtividadeServico(
    atividades: Array<{ idAtividade: number; valorAtividade: number; receitasAtividade: unknown[] }>,
    anexo: AnexoSimplesNacional,
    grupos: GrupoQualificacaoReceita[],
    chaveAtividadeServico: ChaveAtividadeServico,
  ): void {
    const porIdAtividade = new Map<number, { valorAtividade: number; receitasAtividade: unknown[] }>();

    for (const grupo of grupos) {
      if (grupo.valor <= 0) continue;
      const issRetidoNaFonte = grupo.qualificacoes.some((q) => q.codigoTributo === CODIGO_TRIBUTO_PGDASD.ISS);
      const issDevidoAOutroMunicipio = grupo.codigoOutroMunicipio !== null;

      let idAtividade: number;
      try {
        idAtividade = resolverIdAtividadeServico(anexo, chaveAtividadeServico, issRetidoNaFonte, issDevidoAOutroMunicipio);
      } catch (erro) {
        if (erro instanceof AnexoNaoSuportadoPgdasdError) throw new BadRequestException(erro.message);
        throw erro;
      }

      const entrada = porIdAtividade.get(idAtividade) ?? { valorAtividade: 0, receitasAtividade: [] };
      entrada.valorAtividade += grupo.valor;
      entrada.receitasAtividade.push({
        valor: grupo.valor,
        codigoOutroMunicipio: grupo.codigoOutroMunicipio,
        // Confirmado contra o cenário oficial: outraUf acompanha codigoOutroMunicipio no
        // payload (achado faltando ao testar contra o trial, 2026-12-05) -- derivado do
        // próprio código (2 primeiros dígitos = UF do IBGE), nunca pede esse dado de novo.
        outraUf: grupo.codigoOutroMunicipio ? ufPorCodigoMunicipio(grupo.codigoOutroMunicipio) : null,
        isencoes: [],
        reducoes: [],
        qualificacoesTributarias: grupo.qualificacoes,
        exigibilidadesSuspensas: [],
      });
      porIdAtividade.set(idAtividade, entrada);
    }

    for (const [idAtividade, dados] of porIdAtividade) {
      atividades.push({ idAtividade, ...dados });
    }
  }
}
