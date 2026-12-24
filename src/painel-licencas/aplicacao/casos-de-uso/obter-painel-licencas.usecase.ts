import { Inject, Injectable } from '@nestjs/common';
import { EMPRESAS_REPOSITORIO, Empresa, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { ListarLicencasComStatusUseCase } from '../../../licencas/aplicacao/casos-de-uso/listar-licencas-com-status.usecase';

export interface ResumoLicencasEmpresa {
  empresaId: string;
  razaoSocial: string;
  cnpj: string;
  ativas: number;
  atrasadas: number;
  emAndamento: number;
  concluidas: number;
  /** Só as atrasadas, já com nome -- base dos avisos no card/tabela (pendente/vencido de verdade, não "ativa" dormente). */
  licencasAtrasadas: Array<{ id: string; nome: string; proximoVencimento: string }>;
}

export interface PainelLicencas {
  propria: ResumoLicencasEmpresa;
  /** null = quem pediu não tem carteira (empresa-cliente comum) -- presente (mesmo vazio) pra contador/admin. */
  carteira: ResumoLicencasEmpresa[] | null;
}

/**
 * Agrega ListarLicencasComStatusUseCase (status ATUAL de cada licença, 1 por licença --
 * diferente do dashboard por ANO de ObterDashboardLicencasUseCase) pra própria empresa +
 * carteira inteira do contador/plataforma -- mesmo formato de ObterPainelFiscalUseCase, só
 * que `empresaPropria` já vem resolvida e com posse verificada pelo controller (rota
 * `empresas/:empresaId/painel-licencas`, igual LicencasController), não precisa resolver
 * pelo token aqui.
 */
@Injectable()
export class ObterPainelLicencasUseCase {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    private readonly listarLicencasComStatus: ListarLicencasComStatusUseCase,
  ) {}

  async executar(empresaPropria: Empresa, contadorIdCarteira: string | null): Promise<PainelLicencas> {
    const propria = await this.resumirEmpresa(empresaPropria);

    const carteira = contadorIdCarteira
      ? await Promise.all((await this.empresasRepositorio.listarPorContador(contadorIdCarteira)).map((e) => this.resumirEmpresa(e)))
      : null;

    return { propria, carteira };
  }

  private async resumirEmpresa(empresa: Empresa): Promise<ResumoLicencasEmpresa> {
    const licencas = await this.listarLicencasComStatus.executar(empresa.id);
    const porStatus = (status: string) => licencas.filter((l) => l.status === status);

    return {
      empresaId: empresa.id,
      razaoSocial: empresa.razaoSocial,
      cnpj: empresa.cnpj,
      ativas: porStatus('ativa').length,
      atrasadas: porStatus('atrasada').length,
      emAndamento: porStatus('emAndamento').length,
      concluidas: porStatus('concluida').length,
      licencasAtrasadas: porStatus('atrasada').map((l) => ({ id: l.id, nome: l.nome, proximoVencimento: l.proximoVencimento })),
    };
  }
}
