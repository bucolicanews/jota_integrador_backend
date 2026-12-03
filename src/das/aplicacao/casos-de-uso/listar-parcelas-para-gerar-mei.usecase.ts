import { ForbiddenException, Inject, Injectable, InternalServerErrorException } from '@nestjs/common';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { ExigirAssinaturaAtivaUseCase } from '../../../assinaturas/aplicacao/casos-de-uso/exigir-assinatura-ativa.usecase';
import { HISTORICO_CONSULTAS_SERVICO, HistoricoConsultasServicoPort, RegistroHistoricoConsulta } from '../../../serpro/aplicacao/portas/historico-consultas-servico.port';
import { VERIFICAR_ACESSO_SERPRO, VerificarAcessoSerproPort } from '../../../serpro/aplicacao/portas/verificar-acesso-serpro.port';
import { idsServicoParcelamentoMei, ProgramaParcelamentoMei } from '../../dominio/parcelamento-mei';
import { ChamarServicoSerproComCreditoService } from './chamar-servico-serpro-com-credito.service';

const CUSTO_OPERACAO = 'PARCELAMENTO_MEI_CONSULTA';

/**
 * PARCELASPARAGERAR2x2 -- lista as parcelas disponíveis pra gerar DAS (não confundir com
 * PEDIDOSPARC2x3, que lista os PEDIDOS de parcelamento, não as parcelas em si).
 * Confirmado contra a doc oficial só pra PARCMEI em 2026-12-02.
 */
@Injectable()
export class ListarParcelasParaGerarMeiUseCase {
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
    const idServico = idsServicoParcelamentoMei(programa).parcelasParaGerar;

    const resposta = await this.chamarServico.executar(empresa, planoId, {
      idSistema: programa,
      idServico,
      dados: '',
      custoOperacao: CUSTO_OPERACAO,
      motivo: `Listar parcelas pra gerar -- ${programa}`,
    });

    if (!resposta.sucesso) {
      throw new InternalServerErrorException('Não foi possível listar as parcelas disponíveis no momento');
    }

    const parcelas = this.extrair(resposta.corpo);
    return this.historico.salvar(empresaId, idServico, { programa, parcelas });
  }

  private extrair(corpo: unknown): Array<{ parcela: number | null; valor: number | null }> {
    try {
      const corpoObj = corpo as { dados?: string };
      if (!corpoObj?.dados) return [];
      const parsed = JSON.parse(corpoObj.dados) as { listaParcela?: Array<{ parcela?: number; valor?: number }> };
      return (parsed.listaParcela ?? []).map((p) => ({ parcela: p.parcela ?? null, valor: p.valor ?? null }));
    } catch {
      return [];
    }
  }
}
