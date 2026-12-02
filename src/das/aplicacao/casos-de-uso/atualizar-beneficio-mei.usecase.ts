import { BadRequestException, ForbiddenException, Inject, Injectable, InternalServerErrorException } from '@nestjs/common';
import { ExigirAssinaturaAtivaUseCase } from '../../../assinaturas/aplicacao/casos-de-uso/exigir-assinatura-ativa.usecase';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { HISTORICO_CONSULTAS_SERVICO, HistoricoConsultasServicoPort, RegistroHistoricoConsulta } from '../../../serpro/aplicacao/portas/historico-consultas-servico.port';
import { VERIFICAR_ACESSO_SERPRO, VerificarAcessoSerproPort } from '../../../serpro/aplicacao/portas/verificar-acesso-serpro.port';
import { ChamarServicoSerproComCreditoService } from './chamar-servico-serpro-com-credito.service';

const ID_SISTEMA_PGMEI = 'PGMEI';
const ID_SERVICO_ATUALIZAR_BENEFICIO = 'ATUBENEFICIO23';
const CUSTO_OPERACAO = 'ATUALIZAR_BENEFICIO_MEI';

export interface InfoBeneficioMei {
  periodoApuracao: string;
  indicadorBeneficio: boolean;
}

export interface ResultadoAtualizacaoBeneficio {
  periodoApuracaoOriginal: string | null;
  indicadorBeneficio: boolean | null;
  periodoApuracaoAgrupado: string | null;
}

/**
 * ATUBENEFICIO23 (PGMEI, funcionalidade Emitir -- confirmada contra a doc oficial em
 * 2026-12-02, apesar do nome "Atualizar" sugerir outra coisa: o catálogo do Integra
 * Contador classifica como Emitir). NUNCA testado contra o SERPRO -- shape inferido só
 * da doc, confirmar contra o trial antes de produção.
 */
@Injectable()
export class AtualizarBeneficioMeiUseCase {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(VERIFICAR_ACESSO_SERPRO) private readonly verificarAcesso: VerificarAcessoSerproPort,
    @Inject(HISTORICO_CONSULTAS_SERVICO) private readonly historico: HistoricoConsultasServicoPort,
    private readonly exigirAssinaturaAtiva: ExigirAssinaturaAtivaUseCase,
    private readonly chamarServico: ChamarServicoSerproComCreditoService,
  ) {}

  async executar(empresaId: string, anoCalendario: string, infoBeneficio: InfoBeneficioMei[]): Promise<RegistroHistoricoConsulta> {
    if (!/^\d{4}$/.test(anoCalendario)) {
      throw new BadRequestException('anoCalendario deve estar no formato AAAA');
    }
    if (infoBeneficio.length === 0) {
      throw new BadRequestException('Informe ao menos um período de apuração');
    }
    for (const info of infoBeneficio) {
      if (!/^\d{6}$/.test(info.periodoApuracao)) {
        throw new BadRequestException('periodoApuracao deve estar no formato AAAAMM');
      }
    }

    const empresa = await this.empresasRepositorio.buscarPorId(empresaId);
    if (!empresa) throw new ForbiddenException('Empresa não encontrada');
    if (empresa.regimeTributario !== 'mei') {
      throw new BadRequestException('Atualizar benefício MEI só se aplica a empresas MEI');
    }

    const acesso = await this.verificarAcesso.possuiAcessoValido(empresaId);
    if (!acesso.valido) throw new ForbiddenException(acesso.motivo ?? 'Empresa sem acesso válido ao SERPRO');

    const planoId = await this.exigirAssinaturaAtiva.executar(empresaId);

    const resposta = await this.chamarServico.executar(empresa, planoId, {
      idSistema: ID_SISTEMA_PGMEI,
      idServico: ID_SERVICO_ATUALIZAR_BENEFICIO,
      dados: JSON.stringify({ anoCalendario: Number(anoCalendario), infoBeneficio }),
      custoOperacao: CUSTO_OPERACAO,
      motivo: `Atualizar benefício MEI -- ano ${anoCalendario}`,
      funcionalidade: 'Emitir',
    });

    if (!resposta.sucesso) {
      throw new InternalServerErrorException('Não foi possível atualizar o benefício no momento');
    }

    const resultados = this.extrair(resposta.corpo);
    return this.historico.salvar(empresaId, ID_SERVICO_ATUALIZAR_BENEFICIO, { anoCalendario, resultados });
  }

  private extrair(corpo: unknown): ResultadoAtualizacaoBeneficio[] {
    try {
      const corpoObj = corpo as { dados?: string };
      if (!corpoObj?.dados) return [];
      const parsed = JSON.parse(corpoObj.dados) as Array<{ paOriginal?: string; indicadorBeneficio?: boolean; paAgrupado?: string }>;
      if (!Array.isArray(parsed)) return [];
      return parsed.map((item) => ({
        periodoApuracaoOriginal: item.paOriginal ?? null,
        indicadorBeneficio: item.indicadorBeneficio ?? null,
        periodoApuracaoAgrupado: item.paAgrupado ?? null,
      }));
    } catch {
      return [];
    }
  }
}
