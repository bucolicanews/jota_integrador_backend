import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { ultimoDiaDoMes } from '../../../apuracao-simples/dominio/receita-mensal';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { DadosItemEfdIcmsIpi, DadosNotaEfdIcmsIpi, GeradorEfdIcmsIpi } from '../../dominio/gerador-efd-icms-ipi';
import { EFD_ICMS_IPI_REPOSITORIO, EfdIcmsIpiRepositorioPort } from '../portas/efd-icms-ipi-repositorio.port';
import { NOTAS_FISCAIS_REPOSITORIO, NotasFiscaisRepositorioPort } from '../portas/notas-fiscais-repositorio.port';

export interface ResultadoGeracaoEfdIcmsIpi {
  conteudo: string;
  avisos: string[];
}

/** Gera o arquivo EFD ICMS/IPI (SPED Fiscal) de uma competência -- ver
 * dominio/gerador-efd-icms-ipi.ts pro layout campo a campo e as simplificações desta versão
 * (Blocos 0+C+E+9 apenas, C170 só em notas de entrada). */
@Injectable()
export class GerarEfdIcmsIpiUseCase {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(EFD_ICMS_IPI_REPOSITORIO) private readonly efdRepositorio: EfdIcmsIpiRepositorioPort,
    @Inject(NOTAS_FISCAIS_REPOSITORIO) private readonly notasFiscaisRepositorio: NotasFiscaisRepositorioPort,
  ) {}

  async executar(empresaId: string, competencia: string): Promise<ResultadoGeracaoEfdIcmsIpi> {
    const empresa = await this.empresasRepositorio.buscarPorId(empresaId);
    if (!empresa) throw new NotFoundException('Empresa não encontrada');

    const config = await this.efdRepositorio.buscarConfiguracao(empresaId);
    if (!config) {
      throw new BadRequestException('Configure os dados do EFD ICMS/IPI antes de gerar (Configurações > SPED Fiscal)');
    }

    const dataInicio = `${competencia}-01`;
    const dataFim = ultimoDiaDoMes(competencia);

    const avisos: string[] = [
      'C170 (itens) só é emitido para notas de ENTRADA -- notas de SAÍDA de emissão própria seguem a regra geral do Guia Prático (só C100+C190, sem C176/C180/C181/C177).',
      'C190 agrupado por CST_ICMS+CFOP apenas -- ALIQ_ICMS sempre 0 (base de cálculo do ICMS por item não é capturada pelo parser hoje).',
      'CST_ICMS pode vir como CSOSN (101-900) quando a contraparte da operação é optante do Simples Nacional -- nunca convertido pra CST real.',
      'VL_BC_ICMS, VL_BC_ICMS_ST, VL_BC_IPI, ALIQ_ICMS, ALIQ_IPI sempre 0 -- bases de cálculo não existem em notas_fiscais_itens hoje.',
      'E110/E520 sem saldo credor de período anterior -- este gerador não mantém histórico de apurações entre competências.',
      'Blocos B/D/G/H/K/1 sempre vazios nesta versão (ISS substituto, transporte/comunicação, CIAP, inventário físico e produção/estoque não modelados).',
      'UNID (C170) deixado em branco -- unidade do item não é capturada pelo parser hoje.',
      'COD_PART (C100) deixado em branco -- cadastro de participantes (registro 0150) não implementado nesta versão.',
    ];

    const notasResumo = (await this.notasFiscaisRepositorio.listarPorPeriodo(empresaId, dataInicio, dataFim)).filter((nota) => nota.status === 'aprovada');

    const itensPorNota = new Map<string, DadosItemEfdIcmsIpi[]>();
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
          cstIpi: item.cstIpi,
        });
        itensPorNota.set(item.notaFiscalId, lista);
      }
    }

    const notasEfd: DadosNotaEfdIcmsIpi[] = notasResumo.map((nota) => ({
      direcao: nota.direcao,
      modelo: nota.modelo,
      numero: nota.numero,
      serie: nota.serie,
      chaveAcesso: nota.chaveAcesso,
      dataEmissao: nota.dataEmissao,
      valorTotal: nota.valorTotal,
      itens: itensPorNota.get(nota.id) ?? [],
    }));

    const gerador = new GeradorEfdIcmsIpi();
    gerador.bloco0(
      { razaoSocial: empresa.razaoSocial, cnpj: empresa.cnpj, codigoMunicipio: empresa.codigoMunicipio, inscricaoMunicipal: empresa.inscricaoMunicipal },
      config,
      dataInicio,
      dataFim,
    );
    gerador.blocoVazio('B');
    gerador.blocoC(notasEfd);
    gerador.blocoVazio('D');
    gerador.blocoE(notasEfd, config.indicadorAtividade, dataInicio, dataFim);
    gerador.blocoVazio('G');
    gerador.blocoVazio('H');
    gerador.blocoVazio('K');
    gerador.blocoVazio('1');
    const conteudo = gerador.finalizar();

    return { conteudo, avisos };
  }
}
