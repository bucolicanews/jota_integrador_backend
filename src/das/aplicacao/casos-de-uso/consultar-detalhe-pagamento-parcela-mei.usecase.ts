import { BadRequestException, ForbiddenException, Inject, Injectable, InternalServerErrorException } from '@nestjs/common';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { ExigirAssinaturaAtivaUseCase } from '../../../assinaturas/aplicacao/casos-de-uso/exigir-assinatura-ativa.usecase';
import { HISTORICO_CONSULTAS_SERVICO, HistoricoConsultasServicoPort, RegistroHistoricoConsulta } from '../../../serpro/aplicacao/portas/historico-consultas-servico.port';
import { VERIFICAR_ACESSO_SERPRO, VerificarAcessoSerproPort } from '../../../serpro/aplicacao/portas/verificar-acesso-serpro.port';
import { idsServicoParcelamentoMei, ProgramaParcelamentoMei } from '../../dominio/parcelamento-mei';
import { ChamarServicoSerproComCreditoService } from './chamar-servico-serpro-com-credito.service';

const CUSTO_OPERACAO = 'PARCELAMENTO_MEI_CONSULTA';

/**
 * DETPAGTOPARC2x5 -- detalhe do pagamento de UMA parcela específica (não confundir com
 * OBTERPARC2x4, que traz o parcelamento inteiro). Confirmado contra a doc oficial só pra
 * PARCMEI em 2026-12-02 -- `anoMesParcela` nunca testado contra o trial.
 */
@Injectable()
export class ConsultarDetalhePagamentoParcelaMeiUseCase {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(VERIFICAR_ACESSO_SERPRO) private readonly verificarAcesso: VerificarAcessoSerproPort,
    @Inject(HISTORICO_CONSULTAS_SERVICO) private readonly historico: HistoricoConsultasServicoPort,
    private readonly exigirAssinaturaAtiva: ExigirAssinaturaAtivaUseCase,
    private readonly chamarServico: ChamarServicoSerproComCreditoService,
  ) {}

  async executar(empresaId: string, programa: ProgramaParcelamentoMei, numeroParcelamento: number, anoMesParcela: string): Promise<RegistroHistoricoConsulta> {
    if (!/^\d{6}$/.test(anoMesParcela)) {
      throw new BadRequestException('anoMesParcela deve estar no formato AAAAMM');
    }

    const empresa = await this.empresasRepositorio.buscarPorId(empresaId);
    if (!empresa) throw new ForbiddenException('Empresa não encontrada');
    if (empresa.regimeTributario !== 'mei') {
      throw new ForbiddenException('Parcelamento MEI só se aplica a empresas MEI');
    }

    const acesso = await this.verificarAcesso.possuiAcessoValido(empresaId);
    if (!acesso.valido) throw new ForbiddenException(acesso.motivo ?? 'Empresa sem acesso válido ao SERPRO');

    const planoId = await this.exigirAssinaturaAtiva.executar(empresaId);
    const idServico = idsServicoParcelamentoMei(programa).detPagtoParc;

    const resposta = await this.chamarServico.executar(empresa, planoId, {
      idSistema: programa,
      idServico,
      dados: JSON.stringify({ numeroParcelamento, anoMesParcela: Number(anoMesParcela) }),
      custoOperacao: CUSTO_OPERACAO,
      motivo: `Consultar detalhe de pagamento -- ${programa} nº ${numeroParcelamento}, parcela ${anoMesParcela}`,
    });

    if (!resposta.sucesso) {
      throw new InternalServerErrorException('Não foi possível consultar o detalhe de pagamento no momento');
    }

    const corpoObj = resposta.corpo as { dados?: string };
    let dados: Record<string, unknown> = {};
    try {
      dados = corpoObj?.dados ? (JSON.parse(corpoObj.dados) as Record<string, unknown>) : {};
    } catch {
      dados = {};
    }

    return this.historico.salvar(empresaId, idServico, { programa, numeroParcelamento, anoMesParcela, detalhe: dados });
  }
}
