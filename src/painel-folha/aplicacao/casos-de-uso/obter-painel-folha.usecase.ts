import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { ehPapelDePlataforma } from '../../../auth/dominio/papel';
import { UsuarioAutenticado } from '../../../auth/apresentacao/tipos/requisicao-autenticada';
import { ESOCIAL_REPOSITORIO, EsocialRepositorioPort, StatusImportacaoEsocial } from '../../../esocial/aplicacao/portas/esocial-repositorio.port';
import { FOLHA_PAGAMENTO_REPOSITORIO, FolhaPagamentoRepositorioPort } from '../../../folha-pagamento/aplicacao/portas/folha-pagamento-repositorio.port';
import { FUNCIONARIOS_REPOSITORIO, FuncionariosRepositorioPort } from '../../../folha-pagamento/aplicacao/portas/funcionarios-repositorio.port';
import { Empresa, EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';

export interface ResumoFolhaCompetencia {
  competencia: string; // AAAA-MM
  /** Quantos funcionários ativos ainda não têm folha calculada nessa competência -- "sem_lancamento"/"rascunho" juntos não bastam, aqui é literalmente nenhuma linha salva. */
  funcionariosSemFolha: number;
  /** Folha calculada (rascunho ou sem_lancamento) mas sem o título a pagar gerado ainda. */
  pendentesDeLancamento: number;
  /** Folha calculada E já com o título a pagar gerado (status "com_lancamento"). */
  comLancamento: number;
}

export interface ResumoEsocialCompetencia {
  competencia: string; // AAAA-MM
  importado: boolean;
  status: StatusImportacaoEsocial | null;
}

export interface ResumoFolhaEmpresa {
  empresaId: string;
  razaoSocial: string;
  cnpj: string;
  funcionariosAtivos: number;
  folha: ResumoFolhaCompetencia;
  esocial: ResumoEsocialCompetencia;
}

export interface PainelFolha {
  propria: ResumoFolhaEmpresa;
  /** null = quem pediu não tem carteira (empresa-cliente comum) -- presente (mesmo vazio) pra contador/admin. */
  carteira: ResumoFolhaEmpresa[] | null;
}

/**
 * Agrega dado JÁ EXISTENTE de folha-pagamento/esocial pra uma visão única -- mesmo padrão
 * de ObterPainelFiscalUseCase (própria empresa do token + carteira pra contador/plataforma),
 * nunca dispara cálculo de folha nem importação eSocial sozinho, só lê o que já está salvo.
 */
@Injectable()
export class ObterPainelFolhaUseCase {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(FUNCIONARIOS_REPOSITORIO) private readonly funcionariosRepositorio: FuncionariosRepositorioPort,
    @Inject(FOLHA_PAGAMENTO_REPOSITORIO) private readonly folhaRepositorio: FolhaPagamentoRepositorioPort,
    @Inject(ESOCIAL_REPOSITORIO) private readonly esocialRepositorio: EsocialRepositorioPort,
  ) {}

  async executar(usuarioAtual: UsuarioAutenticado): Promise<PainelFolha> {
    const { empresaPropria, contadorIdCarteira } = await this.resolverContexto(usuarioAtual);
    const competencia = this.competenciaAtual();
    const propria = await this.resumirEmpresa(empresaPropria, competencia);

    const carteira = contadorIdCarteira
      ? await Promise.all(
          (await this.empresasRepositorio.listarPorContador(contadorIdCarteira)).map((e) => this.resumirEmpresa(e, competencia)),
        )
      : null;

    return { propria, carteira };
  }

  private async resolverContexto(usuarioAtual: UsuarioAutenticado): Promise<{ empresaPropria: Empresa; contadorIdCarteira: string | null }> {
    if (usuarioAtual.empresaId) {
      const empresa = await this.empresasRepositorio.buscarPorId(usuarioAtual.empresaId);
      if (!empresa) throw new NotFoundException('Empresa não encontrada');
      return { empresaPropria: empresa, contadorIdCarteira: null };
    }

    if (ehPapelDePlataforma(usuarioAtual.escopo)) {
      const empresa = await this.empresasRepositorio.buscarEmpresaInternaDaPlataforma();
      if (!empresa) throw new NotFoundException('Empresa interna da plataforma não encontrada');
      return { empresaPropria: empresa, contadorIdCarteira: empresa.contadorId };
    }

    if (usuarioAtual.contadorId) {
      const empresa = await this.empresasRepositorio.buscarEmpresaInternaDoContador(usuarioAtual.contadorId);
      if (!empresa) throw new NotFoundException('Empresa interna do contador não encontrada');
      return { empresaPropria: empresa, contadorIdCarteira: usuarioAtual.contadorId };
    }

    throw new ForbiddenException('Sem vínculo de empresa ou contador');
  }

  private competenciaAtual(): string {
    const hoje = new Date();
    return `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`;
  }

  private async resumirEmpresa(empresa: Empresa, competencia: string): Promise<ResumoFolhaEmpresa> {
    const funcionariosAtivos = await this.funcionariosRepositorio.listarPorEmpresa(empresa.id, true);
    const folhasDaCompetencia = await this.folhaRepositorio.listarPorEmpresaCompetencia(empresa.id, `${competencia}-01`);
    const importacaoEsocial = await this.esocialRepositorio.buscarImportacaoPorCompetencia(empresa.id, `${competencia}-01`);

    return {
      empresaId: empresa.id,
      razaoSocial: empresa.razaoSocial,
      cnpj: empresa.cnpj,
      funcionariosAtivos: funcionariosAtivos.length,
      folha: {
        competencia,
        funcionariosSemFolha: Math.max(funcionariosAtivos.length - folhasDaCompetencia.length, 0),
        pendentesDeLancamento: folhasDaCompetencia.filter((f) => f.status !== 'com_lancamento').length,
        comLancamento: folhasDaCompetencia.filter((f) => f.status === 'com_lancamento').length,
      },
      esocial: {
        competencia,
        importado: importacaoEsocial !== null,
        status: importacaoEsocial?.status ?? null,
      },
    };
  }
}
