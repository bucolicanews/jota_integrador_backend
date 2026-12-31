import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { CONTAS_RECEBER_REPOSITORIO, ContasReceberRepositorioPort } from '../../../contas-a-receber/aplicacao/portas/contas-receber-repositorio.port';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { CONTADORES_REPOSITORIO, ContadoresRepositorioPort } from '../../../contadores/aplicacao/portas/contadores-repositorio.port';
import {
  LINKS_PAGAMENTO_PARCELA_REPOSITORIO,
  LinksPagamentoParcelaRepositorioPort,
} from '../portas/links-pagamento-parcela-repositorio.port';

export type StatusLinkPagamentoPublico = 'pendente' | 'pago' | 'cancelado' | 'falhou';

export interface LinkPagamentoPublico {
  valor: number;
  numeroParcela: number;
  descricao: string;
  /** Razão social de quem está cobrando -- contador (interna_contador) ou a própria empresa. */
  empresaNome: string;
  status: StatusLinkPagamentoPublico;
}

/**
 * Endpoint público (sem usuário autenticado, token opaco) -- a página /pagar/:token
 * consulta aqui pra saber o que mostrar: dados da cobrança + status atual (se já foi
 * pago por outro meio, ou a parcela foi cancelada depois do link gerado, mostra isso em
 * vez do formulário de pagamento).
 */
@Injectable()
export class ObterLinkPagamentoPublicoUseCase {
  constructor(
    @Inject(LINKS_PAGAMENTO_PARCELA_REPOSITORIO) private readonly linksRepositorio: LinksPagamentoParcelaRepositorioPort,
    @Inject(CONTAS_RECEBER_REPOSITORIO) private readonly contasReceberRepositorio: ContasReceberRepositorioPort,
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(CONTADORES_REPOSITORIO) private readonly contadoresRepositorio: ContadoresRepositorioPort,
  ) {}

  async executar(token: string): Promise<LinkPagamentoPublico> {
    const link = await this.linksRepositorio.buscarPorToken(token);
    if (!link) throw new NotFoundException('Link de pagamento não encontrado');

    const parcela = await this.contasReceberRepositorio.obterParcela(link.parcelaId);
    if (!parcela) throw new NotFoundException('Parcela não encontrada');

    const conta = await this.contasReceberRepositorio.obterPorId(parcela.contaReceberId);
    const empresa = await this.empresasRepositorio.buscarPorId(link.empresaId);
    if (!empresa) throw new NotFoundException('Empresa não encontrada');

    // Mesma resolução de identidade de resolverDadosEmpresaParaTags (contratos/dominio/
    // contrato.ts) -- empresa interna_contador não tem dado cadastral de verdade, quem
    // emite é o contador dono dela.
    let empresaNome = empresa.razaoSocial;
    if (empresa.tipo === 'interna_contador') {
      const contador = await this.contadoresRepositorio.buscarPorId(empresa.contadorId);
      if (contador) empresaNome = contador.nome;
    }

    // Parcela cancelada depois do link ter sido gerado tem prioridade sobre o status do
    // link em si -- a cobrança não existe mais, não importa se alguém tentou pagar antes.
    let status: StatusLinkPagamentoPublico;
    if (parcela.cancelada || parcela.status === 'cancelada') {
      status = 'cancelado';
    } else if (link.status === 'pago' || parcela.status === 'recebida') {
      status = 'pago';
    } else if (link.status === 'falhou') {
      status = 'falhou';
    } else {
      status = 'pendente';
    }

    return {
      valor: link.valor,
      numeroParcela: parcela.numeroParcela,
      descricao: conta?.descricao ?? '',
      empresaNome,
      status,
    };
  }
}
