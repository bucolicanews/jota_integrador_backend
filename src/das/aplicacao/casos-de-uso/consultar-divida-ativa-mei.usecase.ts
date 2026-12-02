import { BadRequestException, ForbiddenException, Inject, Injectable, InternalServerErrorException } from '@nestjs/common';
import { ExigirAssinaturaAtivaUseCase } from '../../../assinaturas/aplicacao/casos-de-uso/exigir-assinatura-ativa.usecase';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { HISTORICO_CONSULTAS_SERVICO, HistoricoConsultasServicoPort, RegistroHistoricoConsulta } from '../../../serpro/aplicacao/portas/historico-consultas-servico.port';
import { VERIFICAR_ACESSO_SERPRO, VerificarAcessoSerproPort } from '../../../serpro/aplicacao/portas/verificar-acesso-serpro.port';
import { ChamarServicoSerproComCreditoService } from './chamar-servico-serpro-com-credito.service';

const ID_SISTEMA_PGMEI = 'PGMEI';
const ID_SERVICO_DIVIDA_ATIVA = 'DIVIDAATIVA24';
const CUSTO_OPERACAO = 'CONSULTA_DIVIDA_ATIVA';

export interface DebitoDividaAtivaMei {
  periodoApuracao: string | null;
  tributo: string | null;
  valor: number | null;
  enteFederado: string | null;
  situacaoDebito: string | null;
}

/**
 * DIVIDAATIVA24 (PGMEI, funcionalidade Consultar -- default) -- NUNCA testado contra o
 * SERPRO. Shape de resposta inferido só da doc oficial, confirmar contra o trial antes
 * de produção.
 */
@Injectable()
export class ConsultarDividaAtivaMeiUseCase {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(VERIFICAR_ACESSO_SERPRO) private readonly verificarAcesso: VerificarAcessoSerproPort,
    @Inject(HISTORICO_CONSULTAS_SERVICO) private readonly historico: HistoricoConsultasServicoPort,
    private readonly exigirAssinaturaAtiva: ExigirAssinaturaAtivaUseCase,
    private readonly chamarServico: ChamarServicoSerproComCreditoService,
  ) {}

  async executar(empresaId: string, anoCalendario: string): Promise<RegistroHistoricoConsulta> {
    if (!/^\d{4}$/.test(anoCalendario)) {
      throw new BadRequestException('anoCalendario deve estar no formato AAAA');
    }

    const empresa = await this.empresasRepositorio.buscarPorId(empresaId);
    if (!empresa) throw new ForbiddenException('Empresa não encontrada');
    if (empresa.regimeTributario !== 'mei') {
      throw new BadRequestException('Consulta de dívida ativa só se aplica a empresas MEI');
    }

    const acesso = await this.verificarAcesso.possuiAcessoValido(empresaId);
    if (!acesso.valido) throw new ForbiddenException(acesso.motivo ?? 'Empresa sem acesso válido ao SERPRO');

    const planoId = await this.exigirAssinaturaAtiva.executar(empresaId);

    const resposta = await this.chamarServico.executar(empresa, planoId, {
      idSistema: ID_SISTEMA_PGMEI,
      idServico: ID_SERVICO_DIVIDA_ATIVA,
      dados: JSON.stringify({ anoCalendario }),
      custoOperacao: CUSTO_OPERACAO,
      motivo: `Consultar dívida ativa MEI -- ano ${anoCalendario}`,
    });

    if (!resposta.sucesso) {
      throw new InternalServerErrorException('Não foi possível consultar a dívida ativa no momento');
    }

    const debitos = this.extrair(resposta.corpo);
    return this.historico.salvar(empresaId, ID_SERVICO_DIVIDA_ATIVA, { anoCalendario, debitos });
  }

  private extrair(corpo: unknown): DebitoDividaAtivaMei[] {
    try {
      const corpoObj = corpo as { dados?: string };
      if (!corpoObj?.dados) return [];
      const parsed = JSON.parse(corpoObj.dados) as Array<{ periodoApuracao?: string; tributo?: string; valor?: number; enteFederado?: string; situacaoDebito?: string }>;
      if (!Array.isArray(parsed)) return [];
      return parsed.map((item) => ({
        periodoApuracao: item.periodoApuracao ?? null,
        tributo: item.tributo ?? null,
        valor: item.valor ?? null,
        enteFederado: item.enteFederado ?? null,
        situacaoDebito: item.situacaoDebito ?? null,
      }));
    } catch {
      return [];
    }
  }
}
