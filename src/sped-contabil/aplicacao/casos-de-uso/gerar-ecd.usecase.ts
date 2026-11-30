import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { FiltroLancamentos, LANCAMENTOS_REPOSITORIO, LancamentosRepositorioPort } from '../../../lancamentos-contabeis/aplicacao/portas/lancamentos-repositorio.port';
import { PLANO_CONTAS_REPOSITORIO, PlanoContasRepositorioPort } from '../../../plano-de-contas/aplicacao/portas/plano-contas-repositorio.port';
import { RELATORIOS_REPOSITORIO, RelatoriosRepositorioPort } from '../../../relatorios/aplicacao/portas/relatorios-repositorio.port';
import { agregarSaldosArvore, GeradorEcd, LancamentoEcd, SaldoContaEcd } from '../../dominio/gerador-ecd';
import { ECD_REPOSITORIO, EcdRepositorioPort } from '../portas/ecd-repositorio.port';

export interface ResultadoGeracaoEcd {
  conteudo: string;
  avisos: string[];
}

/** Gera o arquivo ECD de um ano-calendário -- ver dominio/gerador-ecd.ts pro layout campo a
 * campo e as simplificações desta versão (sempre ano completo, sem Plano de Contas
 * Referencial, sem Bloco K). */
@Injectable()
export class GerarEcdUseCase {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(ECD_REPOSITORIO) private readonly ecdRepositorio: EcdRepositorioPort,
    @Inject(PLANO_CONTAS_REPOSITORIO) private readonly planoContasRepositorio: PlanoContasRepositorioPort,
    @Inject(RELATORIOS_REPOSITORIO) private readonly relatoriosRepositorio: RelatoriosRepositorioPort,
    @Inject(LANCAMENTOS_REPOSITORIO) private readonly lancamentosRepositorio: LancamentosRepositorioPort,
  ) {}

  async executar(empresaId: string, ano: number): Promise<ResultadoGeracaoEcd> {
    const empresa = await this.empresasRepositorio.buscarPorId(empresaId);
    if (!empresa) throw new NotFoundException('Empresa não encontrada');

    const config = await this.ecdRepositorio.buscarConfiguracao(empresaId);
    if (!config) {
      throw new BadRequestException('Configure os dados do ECD antes de gerar (Configurações > ECD)');
    }

    const dataInicio = `${ano}-01-01`;
    const dataFim = `${ano}-12-31`;

    const avisos: string[] = [
      'Sempre ano-calendário completo (01/01-31/12) -- abertura/cisão/fusão/incorporação/extinção no meio do ano não são tratados nesta versão.',
      'Plano de Contas Referencial (I051) não gerado -- mapeamento é facultativo, não implementado.',
      'Bloco K (conglomerados econômicos) não gerado -- condicionado a consolidação de demonstrações, fora do caso típico.',
      'I030 (termo de abertura): campos de protocolo DNRC (NIRE do livro, número de ordem, datas de arquivamento) não são geridos pelo sistema -- deixados em branco.',
      'COD_CCUS (centro de custo) e COD_PART (participante) não modelados em lançamento contábil -- sempre em branco.',
      'COD_NAT (I050) e IND_COD_AGL (J100/J150) usam convenção comum do SPED, não confirmada byte a byte contra a tabela oficial -- revisar antes de declaração real.',
    ];

    const contas = await this.planoContasRepositorio.listarPorEmpresa(empresaId);

    const saldosPeriodo = await this.relatoriosRepositorio.obterSaldosPeriodo(empresaId, dataInicio, dataFim);
    const saldosAnaliticos = new Map<string, SaldoContaEcd>(
      saldosPeriodo.map((saldo) => [
        saldo.contaId,
        { contaId: saldo.contaId, saldoInicial: saldo.saldoInicial, totalDebito: saldo.totalDebito, totalCredito: saldo.totalCredito, saldoFinal: saldo.saldoFinal },
      ]),
    );
    const saldosAgregados = agregarSaldosArvore(contas, saldosAnaliticos);

    const filtro: FiltroLancamentos = { dataInicio, dataFim };
    const lancamentosContabeis = await this.lancamentosRepositorio.listarPorEmpresa(empresaId, filtro);
    const lancamentosEcd: LancamentoEcd[] = lancamentosContabeis.map((lancamento) => ({
      dataCompetencia: lancamento.dataCompetencia,
      historico: lancamento.historico,
      partidas: lancamento.partidas.map((partida) => ({ contaId: partida.contaId, tipo: partida.tipo, valor: partida.valor })),
    }));

    const gerador = new GeradorEcd();
    gerador.bloco0(
      { razaoSocial: empresa.razaoSocial, cnpj: empresa.cnpj, codigoMunicipio: empresa.codigoMunicipio, inscricaoMunicipal: empresa.inscricaoMunicipal },
      { uf: config.uf, inscricaoEstadual: config.inscricaoEstadual, nire: config.nire, indicadorGrandePorte: config.indicadorGrandePorte },
      dataInicio,
      dataFim,
    );
    gerador.blocoC();
    gerador.blocoI(contas, saldosAnaliticos, lancamentosEcd, dataInicio, dataFim);
    gerador.blocoJ(contas, saldosAgregados, dataInicio, dataFim);
    gerador.blocoVazio('K');
    const conteudo = gerador.finalizar();

    return { conteudo, avisos };
  }
}
