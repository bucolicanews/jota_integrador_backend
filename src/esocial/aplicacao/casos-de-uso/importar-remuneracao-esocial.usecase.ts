import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { AuditoriaService } from '../../../common/auditoria/auditoria.service';
import { SupabaseService } from '../../../common/supabase/supabase.service';
import { GerarTitulosFolhaEsocialService } from '../../dominio/gerar-titulos-folha-esocial.service';
import { ClassificacaoTrabalhador, inferirClassificacaoPorCodCateg, parseXmlEvtRemun } from '../../dominio/parser-xml-evt-remun';
import { ArquivoImportacaoEsocial, ESOCIAL_REPOSITORIO, EsocialRepositorioPort, StatusImportacaoEsocial } from '../portas/esocial-repositorio.port';

export type { ClassificacaoTrabalhador };

export interface ArquivoRemuneracaoParaImportar {
  xml: string;
  /** Omitido = tenta inferir pelo codCateg do XML (ver inferirClassificacaoPorCodCateg);
   * quando informado, sempre vence a inferência (usuário corrigindo manualmente). */
  classificacao?: ClassificacaoTrabalhador;
}

export interface DadosImportarRemuneracaoEsocial {
  empresaId: string;
  arquivos: ArquivoRemuneracaoParaImportar[];
  /** false = só calcula e devolve o preview, não cria nada -- alimenta a tela de
   * confirmação antes de gravar algo contábil de verdade. */
  confirmar: boolean;
  usuarioAtualId: string;
}

export interface ArquivoRemuneracaoProcessado {
  cpfTrab: string;
  codCateg: string;
  /** Resultado final usado no cálculo -- da inferência por codCateg, ou do override manual do arquivo. */
  classificacao: ClassificacaoTrabalhador | null;
  bruto: number;
  inss: number;
}

export interface ResultadoImportacaoRemuneracao {
  /** null quando confirmar=false (só preview, nada foi criado ainda). */
  importacaoId: string | null;
  /** null quando confirmar=false. 'sem_lancamento' quando confirmada sem config de contas
   * ainda -- usar EfetuarLancamentoImportacaoEsocialUseCase depois de configurar. */
  status: StatusImportacaoEsocial | null;
  /** [] quando confirmar=false ou status=sem_lancamento (nenhum título criado ainda). */
  contasPagarIds: string[];
  competencia: string;
  brutoSalarios: number;
  brutoProLabore: number;
  totalInss: number;
  totalFgts: number;
  /** Por arquivo -- front usa pra mostrar o que foi detectado e deixar corrigir antes de confirmar. */
  arquivos: ArquivoRemuneracaoProcessado[];
}

/** Número da rubrica eSocial pra INSS -- fixo, confirmado contra 2 XMLs reais (ver sessão de análise 2026-11-16). */
const NUMERO_RUBRICA_INSS = 71;

/**
 * Soma bruto (proventos) e INSS (rubrica 71) por classificação. A importação em si (arquivos
 * + totais) é SEMPRE persistida quando confirmar=true, em importacoes_esocial -- é essa
 * persistência (sessão 2026-11-17, antes não existia) que permite: (1) bloquear reimportar a
 * mesma competência/arquivo (bug real encontrado nessa sessão -- sem isso, cada reimportação
 * duplicava os títulos "Folha -- ..."), (2) importar sem config de contas ainda (status
 * sem_lancamento, título gerado depois via EfetuarLancamentoImportacaoEsocialUseCase), (3)
 * excluir a importação depois (ExcluirImportacaoEsocialUseCase).
 */
@Injectable()
export class ImportarRemuneracaoEsocialUseCase {
  constructor(
    @Inject(ESOCIAL_REPOSITORIO) private readonly esocialRepositorio: EsocialRepositorioPort,
    private readonly gerarTitulosFolha: GerarTitulosFolhaEsocialService,
    private readonly supabase: SupabaseService,
    private readonly auditoria: AuditoriaService,
  ) {}

  async executar(dados: DadosImportarRemuneracaoEsocial): Promise<ResultadoImportacaoRemuneracao> {
    if (dados.arquivos.length === 0) {
      throw new BadRequestException('Envie ao menos 1 arquivo S-1200');
    }

    let brutoSalarios = 0;
    let brutoProLabore = 0;
    let inssSalarios = 0;
    let inssProLabore = 0;
    let competencia: string | null = null;
    const arquivosProcessados: ArquivoRemuneracaoProcessado[] = [];
    const semClassificacao: string[] = [];
    const cpfsVistos = new Set<string>();
    const cpfsDuplicados = new Set<string>();

    for (const arquivo of dados.arquivos) {
      let remuneracao;
      try {
        remuneracao = parseXmlEvtRemun(arquivo.xml);
      } catch (erro: any) {
        throw new BadRequestException(`Falha ao ler XML: ${erro.message}`);
      }

      if (competencia === null) {
        competencia = remuneracao.competencia;
      } else if (competencia !== remuneracao.competencia) {
        throw new BadRequestException(`Arquivos de competências diferentes na mesma importação (${competencia} e ${remuneracao.competencia})`);
      }

      // Arquivo repetido -- 2 XMLs do mesmo trabalhador no mesmo lote (ex: usuário arrastou o
      // mesmo arquivo 2x por engano). Entre lotes diferentes, a competência já inteira fica
      // bloqueada pela unique de importacoes_esocial, então isso só importa dentro do lote.
      if (cpfsVistos.has(remuneracao.cpfTrab)) cpfsDuplicados.add(remuneracao.cpfTrab);
      cpfsVistos.add(remuneracao.cpfTrab);

      const bruto = remuneracao.itens.filter((i) => i.tipo === 'provento').reduce((soma, i) => soma + i.valor, 0);
      const inss = remuneracao.itens.filter((i) => i.numeroRubrica === NUMERO_RUBRICA_INSS).reduce((soma, i) => soma + i.valor, 0);
      // Override manual (arquivo.classificacao) sempre vence a inferência automática por codCateg.
      const classificacao = arquivo.classificacao ?? inferirClassificacaoPorCodCateg(remuneracao.codCateg);

      if (classificacao === null) {
        semClassificacao.push(remuneracao.cpfTrab);
      } else if (classificacao === 'funcionario') {
        brutoSalarios += bruto;
        inssSalarios += inss;
      } else {
        brutoProLabore += bruto;
        inssProLabore += inss;
      }
      arquivosProcessados.push({ cpfTrab: remuneracao.cpfTrab, codCateg: remuneracao.codCateg, classificacao, bruto, inss });
    }

    if (cpfsDuplicados.size > 0) {
      throw new BadRequestException(`Arquivo(s) repetido(s) nesta importação pro(s) CPF(s): ${Array.from(cpfsDuplicados).join(', ')}`);
    }

    if (dados.confirmar && semClassificacao.length > 0) {
      throw new BadRequestException(`Não foi possível identificar automaticamente se é salário ou pró-labore pro(s) CPF(s): ${semClassificacao.join(', ')}. Escolha manualmente antes de confirmar.`);
    }

    const brutoTotal = brutoSalarios + brutoProLabore;
    const totalInss = inssSalarios + inssProLabore;
    const totalFgts = await this.calcularFgts(brutoTotal, competencia!);

    if (!dados.confirmar) {
      return { importacaoId: null, status: null, contasPagarIds: [], competencia: competencia!, brutoSalarios, brutoProLabore, totalInss, totalFgts, arquivos: arquivosProcessados };
    }

    // Competência repetida -- trava real (bug encontrado: sem isso, reimportar duplicava
    // os títulos "Folha -- ..." a cada clique em confirmar).
    const jaImportada = await this.esocialRepositorio.buscarImportacaoPorCompetencia(dados.empresaId, competencia!);
    if (jaImportada) {
      throw new BadRequestException(
        `Competência ${competencia} já foi importada em ${new Date(jaImportada.criadoEm).toLocaleDateString('pt-BR')} (status: ${jaImportada.status}). Exclua a importação antes de reimportar.`,
      );
    }

    const configuracao = await this.esocialRepositorio.buscarConfiguracaoLancamentos(dados.empresaId);

    const arquivosParaPersistir: ArquivoImportacaoEsocial[] = arquivosProcessados.map((a) => ({
      cpfTrab: a.cpfTrab,
      codCateg: a.codCateg,
      classificacao: a.classificacao!,
      bruto: a.bruto,
      inss: a.inss,
    }));

    let contasPagarIds: string[] = [];
    let status: StatusImportacaoEsocial = 'sem_lancamento';
    if (configuracao) {
      contasPagarIds = await this.gerarTitulosFolha.executar({
        empresaId: dados.empresaId,
        competencia: competencia!,
        config: configuracao,
        brutoSalarios,
        brutoProLabore,
        totalInss,
        totalFgts,
        criadoPor: dados.usuarioAtualId,
      });
      status = 'com_lancamento';
    }

    const importacao = await this.esocialRepositorio.criarImportacao({
      empresaId: dados.empresaId,
      competencia: competencia!,
      status,
      brutoSalarios,
      brutoProLabore,
      totalInss,
      totalFgts,
      criadoPor: dados.usuarioAtualId,
      arquivos: arquivosParaPersistir,
    });

    await this.auditoria.registrar({
      usuarioId: dados.usuarioAtualId,
      empresaId: dados.empresaId,
      acao: 'IMPORTAR_REMUNERACAO_ESOCIAL',
      recurso: `importacoes_esocial:${importacao.id}`,
      dadosNovos: { competencia, status, brutoSalarios, brutoProLabore, totalInss, totalFgts, contasPagarIds, arquivos: dados.arquivos.length },
    });

    return { importacaoId: importacao.id, status, contasPagarIds, competencia: competencia!, brutoSalarios, brutoProLabore, totalInss, totalFgts, arquivos: arquivosProcessados };
  }

  /** Alíquota FGTS vigente na competência, via tabelas_tributarias -- 0 se não houver tabela cadastrada pra essa data (partida de FGTS simplesmente não entra). */
  private async calcularFgts(brutoTotal: number, competencia: string): Promise<number> {
    const dataCompetencia = `${competencia}-01`;
    const { data, error } = await this.supabase.admin
      .from('tabelas_tributarias')
      .select('parametros')
      .eq('tipo', 'fgts')
      .lte('vigencia_inicio', dataCompetencia)
      .or(`vigencia_fim.is.null,vigencia_fim.gte.${dataCompetencia}`)
      .order('vigencia_inicio', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error || !data) return 0;
    const aliquota = (data.parametros as { aliquota_percentual?: number })?.aliquota_percentual;
    return aliquota ? Math.round(brutoTotal * (aliquota / 100) * 100) / 100 : 0;
  }
}
