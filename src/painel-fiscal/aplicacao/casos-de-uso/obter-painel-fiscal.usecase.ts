import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { ehPapelDePlataforma } from '../../../auth/dominio/papel';
import { UsuarioAutenticado } from '../../../auth/apresentacao/tipos/requisicao-autenticada';
import { statusApresentacao } from '../../../das/dominio/das';
import { DAS_REPOSITORIO, DasRepositorioPort } from '../../../das/aplicacao/portas/das-repositorio.port';
import { EMPRESAS_REPOSITORIO, Empresa, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { HISTORICO_CONSULTAS_SERVICO, HistoricoConsultasServicoPort } from '../../../serpro/aplicacao/portas/historico-consultas-servico.port';

const ID_SERVICO_DEFIS = 'CONSDECLARACAO142';
const ID_SERVICO_DASNSIMEI = 'CONSULTIMADECREC152';

export interface UltimaConsultaDeclaracao {
  consultadoEm: string;
  resultado: Record<string, unknown>;
}

/** `aplicavel=false` = regime da empresa nem usa essa declaração (frontend esconde o campo); `aplicavel=true, ultimaConsulta=null` = regime usa mas ninguém consultou ainda -- nunca dispara consulta nova sozinho (custaria crédito SERPRO), só mostra "nunca consultado". */
export interface StatusDeclaracao {
  aplicavel: boolean;
  ultimaConsulta: UltimaConsultaDeclaracao | null;
}

export interface ResumoFiscalEmpresa {
  empresaId: string;
  razaoSocial: string;
  cnpj: string;
  regimeTributario: string | null;
  dasVencidos: number;
  dasPendentes: number;
  proximoVencimentoDas: string | null;
  declaracaoDefis: StatusDeclaracao;
  declaracaoDasnSimei: StatusDeclaracao;
}

export interface PainelFiscal {
  propria: ResumoFiscalEmpresa;
  /** null = quem pediu não tem carteira (empresa-cliente comum) -- presente (mesmo vazio) pra contador/admin. */
  carteira: ResumoFiscalEmpresa[] | null;
}

/**
 * Agrega dado JÁ EXISTENTE de 3 módulos pra uma visão fiscal única -- nunca chama o SERPRO
 * ao vivo (DEFIS/DASN-SIMEI usam só o último resultado em cache de HistoricoConsultasServicoPort,
 * pra não cobrar crédito a cada carregamento de tela, decisão explícita do usuário 2026-12-24).
 * "Própria" = a empresa do token (empresa-cliente) ou a empresa interna (contador/plataforma).
 * "Carteira" = só presente pra contador/plataforma, mesmo mecanismo de EmpresasController.listar().
 */
@Injectable()
export class ObterPainelFiscalUseCase {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(DAS_REPOSITORIO) private readonly dasRepositorio: DasRepositorioPort,
    @Inject(HISTORICO_CONSULTAS_SERVICO) private readonly historico: HistoricoConsultasServicoPort,
  ) {}

  async executar(usuarioAtual: UsuarioAutenticado): Promise<PainelFiscal> {
    const { empresaPropria, contadorIdCarteira } = await this.resolverContexto(usuarioAtual);
    const propria = await this.resumirEmpresa(empresaPropria);

    const carteira = contadorIdCarteira
      ? await Promise.all((await this.empresasRepositorio.listarPorContador(contadorIdCarteira)).map((e) => this.resumirEmpresa(e)))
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

  private async resumirEmpresa(empresa: Empresa): Promise<ResumoFiscalEmpresa> {
    const dasAplicavel = empresa.regimeTributario === 'mei' || empresa.regimeTributario === 'simples_nacional';
    const itensDas = dasAplicavel ? await this.dasRepositorio.listarPorEmpresa(empresa.id, empresa.regimeTributario as 'mei' | 'simples_nacional') : [];
    const hoje = new Date();
    const comStatus = itensDas.map((item) => ({ ...item, statusApresentacao: statusApresentacao(item, hoje) }));
    const vencidos = comStatus.filter((item) => item.statusApresentacao === 'vencido');
    const pendentes = comStatus.filter((item) => item.statusApresentacao === 'pendente').sort((a, b) => (a.vencimento < b.vencimento ? -1 : 1));

    return {
      empresaId: empresa.id,
      razaoSocial: empresa.razaoSocial,
      cnpj: empresa.cnpj,
      regimeTributario: empresa.regimeTributario,
      dasVencidos: vencidos.length,
      dasPendentes: pendentes.length,
      proximoVencimentoDas: pendentes[0]?.vencimento ?? null,
      declaracaoDefis: await this.obterStatusDeclaracao(empresa.id, empresa.regimeTributario === 'simples_nacional', ID_SERVICO_DEFIS),
      declaracaoDasnSimei: await this.obterStatusDeclaracao(empresa.id, empresa.regimeTributario === 'mei', ID_SERVICO_DASNSIMEI),
    };
  }

  private async obterStatusDeclaracao(empresaId: string, aplicavel: boolean, idServico: string): Promise<StatusDeclaracao> {
    if (!aplicavel) return { aplicavel: false, ultimaConsulta: null };
    const registros = await this.historico.listar(empresaId, idServico);
    if (registros.length === 0) return { aplicavel: true, ultimaConsulta: null };
    const ultimo = registros.sort((a, b) => (a.criadoEm < b.criadoEm ? 1 : -1))[0];
    return { aplicavel: true, ultimaConsulta: { consultadoEm: ultimo.criadoEm, resultado: ultimo.resultado } };
  }
}
