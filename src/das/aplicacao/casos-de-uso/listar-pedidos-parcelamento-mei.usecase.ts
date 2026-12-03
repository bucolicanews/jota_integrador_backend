import { ForbiddenException, Inject, Injectable, InternalServerErrorException } from '@nestjs/common';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { ExigirAssinaturaAtivaUseCase } from '../../../assinaturas/aplicacao/casos-de-uso/exigir-assinatura-ativa.usecase';
import { HISTORICO_CONSULTAS_SERVICO, HistoricoConsultasServicoPort, RegistroHistoricoConsulta } from '../../../serpro/aplicacao/portas/historico-consultas-servico.port';
import { VERIFICAR_ACESSO_SERPRO, VerificarAcessoSerproPort } from '../../../serpro/aplicacao/portas/verificar-acesso-serpro.port';
import { idsServicoParcelamentoMei, ProgramaParcelamentoMei } from '../../dominio/parcelamento-mei';
import { ChamarServicoSerproComCreditoService } from './chamar-servico-serpro-com-credito.service';

const CUSTO_OPERACAO = 'PARCELAMENTO_MEI_CONSULTA';

/**
 * PEDIDOSPARC2x3 -- lista todos os pedidos de parcelamento de um programa (PARCMEI/
 * PARCMEI-ESP/PERTMEI/RELPMEI). Confirmado contra a doc oficial só pra PARCMEI em
 * 2026-12-02 (`dados` vazio, `""`) -- os outros 3 programas presumem o mesmo shape.
 */
@Injectable()
export class ListarPedidosParcelamentoMeiUseCase {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(VERIFICAR_ACESSO_SERPRO) private readonly verificarAcesso: VerificarAcessoSerproPort,
    @Inject(HISTORICO_CONSULTAS_SERVICO) private readonly historico: HistoricoConsultasServicoPort,
    private readonly exigirAssinaturaAtiva: ExigirAssinaturaAtivaUseCase,
    private readonly chamarServico: ChamarServicoSerproComCreditoService,
  ) {}

  async executar(empresaId: string, programa: ProgramaParcelamentoMei): Promise<RegistroHistoricoConsulta> {
    const empresa = await this.empresasRepositorio.buscarPorId(empresaId);
    if (!empresa) throw new ForbiddenException('Empresa não encontrada');
    if (empresa.regimeTributario !== 'mei') {
      throw new ForbiddenException('Parcelamento MEI só se aplica a empresas MEI');
    }

    const acesso = await this.verificarAcesso.possuiAcessoValido(empresaId);
    if (!acesso.valido) throw new ForbiddenException(acesso.motivo ?? 'Empresa sem acesso válido ao SERPRO');

    const planoId = await this.exigirAssinaturaAtiva.executar(empresaId);
    const idServico = idsServicoParcelamentoMei(programa).pedidosParc;

    const resposta = await this.chamarServico.executar(empresa, planoId, {
      idSistema: programa,
      idServico,
      dados: '',
      custoOperacao: CUSTO_OPERACAO,
      motivo: `Listar pedidos de parcelamento ${programa}`,
    });

    if (!resposta.sucesso) {
      throw new InternalServerErrorException('Não foi possível listar os pedidos de parcelamento no momento');
    }

    const pedidos = this.extrair(resposta.corpo);
    return this.historico.salvar(empresaId, idServico, { programa, pedidos });
  }

  private extrair(corpo: unknown): Array<{ numero: number | null; dataDoPedido: number | null; situacao: string | null; dataDaSituacao: number | null }> {
    try {
      const corpoObj = corpo as { dados?: string };
      if (!corpoObj?.dados) return [];
      const parsed = JSON.parse(corpoObj.dados) as { parcelamentos?: Array<{ numero?: number; dataDoPedido?: number; situacao?: string; dataDaSituacao?: number }> };
      return (parsed.parcelamentos ?? []).map((p) => ({
        numero: p.numero ?? null,
        dataDoPedido: p.dataDoPedido ?? null,
        situacao: p.situacao ?? null,
        dataDaSituacao: p.dataDaSituacao ?? null,
      }));
    } catch {
      return [];
    }
  }
}
