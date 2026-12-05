import { ForbiddenException, Inject, Injectable, InternalServerErrorException } from '@nestjs/common';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { ExigirAssinaturaAtivaUseCase } from '../../../assinaturas/aplicacao/casos-de-uso/exigir-assinatura-ativa.usecase';
import { HISTORICO_CONSULTAS_SERVICO, HistoricoConsultasServicoPort, RegistroHistoricoConsulta } from '../../../serpro/aplicacao/portas/historico-consultas-servico.port';
import { VERIFICAR_ACESSO_SERPRO, VerificarAcessoSerproPort } from '../../../serpro/aplicacao/portas/verificar-acesso-serpro.port';
import { ChamarServicoSerproComCreditoService } from './chamar-servico-serpro-com-credito.service';

const ID_SISTEMA_DEFIS = 'DEFIS';
const ID_SERVICO_CONSULTAR = 'CONSDECLARACAO142';
const CUSTO_OPERACAO = 'DEFIS';

/**
 * CONSDECLARACAO142 (DEFIS) -- lista todas as declarações DEFIS já transmitidas pelo
 * contribuinte dentro do período não decadente. `dados` vazio na requisição (confirmado
 * contra a doc oficial 2026-12-05). Resposta é um array de {anoCalendario, idDefis,
 * tipo(1-4), dataHora} -- sem PDF, só metadados (pra isso usar CONSDECREC144).
 */
@Injectable()
export class ConsultarDeclaracoesDefisUseCase {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(VERIFICAR_ACESSO_SERPRO) private readonly verificarAcesso: VerificarAcessoSerproPort,
    @Inject(HISTORICO_CONSULTAS_SERVICO) private readonly historico: HistoricoConsultasServicoPort,
    private readonly exigirAssinaturaAtiva: ExigirAssinaturaAtivaUseCase,
    private readonly chamarServico: ChamarServicoSerproComCreditoService,
  ) {}

  async executar(empresaId: string): Promise<RegistroHistoricoConsulta> {
    const empresa = await this.empresasRepositorio.buscarPorId(empresaId);
    if (!empresa) throw new ForbiddenException('Empresa não encontrada');
    if (empresa.regimeTributario !== 'simples_nacional') {
      throw new ForbiddenException('DEFIS só se aplica a empresas do Simples Nacional (ME/EPP)');
    }

    const acesso = await this.verificarAcesso.possuiAcessoValido(empresaId);
    if (!acesso.valido) throw new ForbiddenException(acesso.motivo ?? 'Empresa sem acesso válido ao SERPRO');

    const planoId = await this.exigirAssinaturaAtiva.executar(empresaId);

    const resposta = await this.chamarServico.executar(empresa, planoId, {
      idSistema: ID_SISTEMA_DEFIS,
      idServico: ID_SERVICO_CONSULTAR,
      dados: '',
      custoOperacao: CUSTO_OPERACAO,
      motivo: 'Consultar declarações DEFIS transmitidas',
    });

    if (!resposta.sucesso) {
      throw new InternalServerErrorException('Não foi possível consultar as declarações DEFIS no momento');
    }

    const declaracoes = this.extrair(resposta.corpo);
    const registro = await this.historico.salvar(empresaId, ID_SERVICO_CONSULTAR, { declaracoes });
    return registro;
  }

  private extrair(corpo: unknown): Array<{ anoCalendario: number | null; idDefis: string | null; tipo: string | null; dataHora: number | null }> {
    try {
      const corpoObj = corpo as { dados?: string };
      if (!corpoObj?.dados) return [];
      const parsed = JSON.parse(corpoObj.dados) as Array<{ anoCalendario?: number; idDefis?: string; tipo?: string; dataHora?: number }>;
      if (!Array.isArray(parsed)) return [];
      return parsed.map((item) => ({
        anoCalendario: item.anoCalendario ?? null,
        idDefis: item.idDefis ?? null,
        tipo: item.tipo ?? null,
        dataHora: item.dataHora ?? null,
      }));
    } catch {
      return [];
    }
  }
}
