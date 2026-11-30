import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { ultimoDiaDoMes } from '../../../apuracao-simples/dominio/receita-mensal';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { DadosItemEfd, DadosNotaEfd, GeradorEfdContribuicoes } from '../../dominio/gerador-efd-contribuicoes';
import { EFD_CONTRIBUICOES_REPOSITORIO, EfdContribuicoesRepositorioPort } from '../portas/efd-contribuicoes-repositorio.port';
import { NOTAS_FISCAIS_REPOSITORIO, NotasFiscaisRepositorioPort } from '../portas/notas-fiscais-repositorio.port';

export interface ResultadoGeracaoEfdContribuicoes {
  conteudo: string;
  avisos: string[];
}

/** Gera o arquivo EFD Contribuições de uma competência -- ver dominio/gerador-efd-contribuicoes.ts
 * pro layout campo a campo e as simplificações desta versão (só regime cumulativo, Bloco C
 * via C100/C170 por documento, Blocos A/D/F/I/P/1 sempre vazios). */
@Injectable()
export class GerarEfdContribuicoesUseCase {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(EFD_CONTRIBUICOES_REPOSITORIO) private readonly efdRepositorio: EfdContribuicoesRepositorioPort,
    @Inject(NOTAS_FISCAIS_REPOSITORIO) private readonly notasFiscaisRepositorio: NotasFiscaisRepositorioPort,
  ) {}

  async executar(empresaId: string, competencia: string): Promise<ResultadoGeracaoEfdContribuicoes> {
    const empresa = await this.empresasRepositorio.buscarPorId(empresaId);
    if (!empresa) throw new NotFoundException('Empresa não encontrada');

    const config = await this.efdRepositorio.buscarConfiguracao(empresaId);
    if (!config) {
      throw new BadRequestException('Configure os dados do EFD Contribuições antes de gerar (Configurações > EFD Contribuições)');
    }
    if (config.regimeApuracao === 'nao_cumulativo') {
      throw new BadRequestException('Apuração não-cumulativa (Lucro Real, crédito de compra) ainda não é suportada nesta versão');
    }

    const dataInicio = `${competencia}-01`;
    const dataFim = ultimoDiaDoMes(competencia);

    const avisos: string[] = [
      'Base de cálculo PIS/COFINS = receita bruta das vendas aprovadas no período, sem dedução de devolução/cancelamento/IPI destacado.',
      'VL_BC_ICMS (C100/C170) não calculado -- coluna de base de cálculo do ICMS não existe em notas_fiscais_itens hoje.',
      'UNID (C170) deixado em branco -- unidade do item não é capturada pelo parser hoje.',
      'COD_PART (C100) deixado em branco -- cadastro de participantes (registro 0150) não implementado nesta versão.',
      'COD_SIT (C100) sempre "00" (regular) -- cancelamento de NFe/NFCe não é modelado em notas_fiscais.status hoje.',
    ];

    const notasResumo = (await this.notasFiscaisRepositorio.listarPorPeriodo(empresaId, dataInicio, dataFim)).filter((nota) => nota.status === 'aprovada');

    const itensPorNota = new Map<string, DadosItemEfd[]>();
    if (notasResumo.length > 0) {
      const itens = await this.notasFiscaisRepositorio.listarItensPorNotas(notasResumo.map((nota) => nota.id));
      for (const item of itens) {
        const lista = itensPorNota.get(item.notaFiscalId) ?? [];
        lista.push({
          numeroItem: item.numeroItem,
          codigoProduto: item.codigoProduto,
          descricao: item.descricao,
          quantidade: item.quantidade,
          valorTotal: item.valorTotal,
          cfop: item.cfop,
          cstIcms: item.cstCsosn,
          valorIcms: item.valorIcms,
          valorIcmsSt: item.valorIcmsSt,
          valorIpi: item.valorIpi,
          cstPis: item.cstPis,
          valorPis: item.valorPis,
          cstCofins: item.cstCofins,
          valorCofins: item.valorCofins,
        });
        itensPorNota.set(item.notaFiscalId, lista);
      }
    }

    const notasEfd: DadosNotaEfd[] = notasResumo.map((nota) => ({
      direcao: nota.direcao,
      modelo: nota.modelo,
      numero: nota.numero,
      serie: nota.serie,
      chaveAcesso: nota.chaveAcesso,
      dataEmissao: nota.dataEmissao,
      valorTotal: nota.valorTotal,
      itens: itensPorNota.get(nota.id) ?? [],
    }));

    const receitaBrutaSaida = notasResumo.filter((nota) => nota.direcao === 'saida').reduce((soma, nota) => soma + nota.valorTotal, 0);

    const gerador = new GeradorEfdContribuicoes();
    gerador.bloco0(
      { razaoSocial: empresa.razaoSocial, cnpj: empresa.cnpj, codigoMunicipio: empresa.codigoMunicipio, inscricaoMunicipal: empresa.inscricaoMunicipal },
      config,
      dataInicio,
      dataFim,
    );
    gerador.blocoVazio('A');
    gerador.blocoC({ razaoSocial: empresa.razaoSocial, cnpj: empresa.cnpj, codigoMunicipio: empresa.codigoMunicipio, inscricaoMunicipal: empresa.inscricaoMunicipal }, notasEfd);
    gerador.blocoVazio('D');
    gerador.blocoVazio('F');
    gerador.blocoVazio('I');
    gerador.blocoM(receitaBrutaSaida);
    gerador.blocoVazio('P');
    gerador.blocoVazio('1');
    const conteudo = gerador.finalizar();

    return { conteudo, avisos };
  }
}
