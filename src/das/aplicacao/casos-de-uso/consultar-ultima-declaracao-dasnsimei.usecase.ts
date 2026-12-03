import { BadRequestException, ForbiddenException, Inject, Injectable, InternalServerErrorException } from '@nestjs/common';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { ExigirAssinaturaAtivaUseCase } from '../../../assinaturas/aplicacao/casos-de-uso/exigir-assinatura-ativa.usecase';
import { HISTORICO_CONSULTAS_SERVICO, HistoricoConsultasServicoPort, RegistroHistoricoConsulta } from '../../../serpro/aplicacao/portas/historico-consultas-servico.port';
import { VERIFICAR_ACESSO_SERPRO, VerificarAcessoSerproPort } from '../../../serpro/aplicacao/portas/verificar-acesso-serpro.port';
import { StorageHistoricoConsultasService } from '../../../serpro/infraestrutura/storage-historico-consultas.service';
import { ChamarServicoSerproComCreditoService } from './chamar-servico-serpro-com-credito.service';

const ID_SISTEMA_DASNSIMEI = 'DASNSIMEI';
const ID_SERVICO_ULTIMA_DECLARACAO = 'CONSULTIMADECREC152';
const CUSTO_OPERACAO = 'DASN_SIMEI';

/**
 * CONSULTIMADECREC152 (DASNSIMEI, funcionalidade Consultar -- default, confirmada contra
 * a doc oficial em 2026-12-02). NUNCA testado contra o SERPRO -- resposta `dados` é um
 * ARRAY (pode ter mais de uma declaração pro mesmo ano-calendário, ex: retificadora),
 * diferente de CONSULTIMADECREC14 (PGDASD, objeto único) -- confirmar contra o trial.
 */
@Injectable()
export class ConsultarUltimaDeclaracaoDasnSimeiUseCase {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(VERIFICAR_ACESSO_SERPRO) private readonly verificarAcesso: VerificarAcessoSerproPort,
    @Inject(HISTORICO_CONSULTAS_SERVICO) private readonly historico: HistoricoConsultasServicoPort,
    private readonly storage: StorageHistoricoConsultasService,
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
      throw new BadRequestException('Consulta de declaração DASN-SIMEI só se aplica a empresas MEI');
    }

    const acesso = await this.verificarAcesso.possuiAcessoValido(empresaId);
    if (!acesso.valido) throw new ForbiddenException(acesso.motivo ?? 'Empresa sem acesso válido ao SERPRO');

    const planoId = await this.exigirAssinaturaAtiva.executar(empresaId);

    const resposta = await this.chamarServico.executar(empresa, planoId, {
      idSistema: ID_SISTEMA_DASNSIMEI,
      idServico: ID_SERVICO_ULTIMA_DECLARACAO,
      dados: JSON.stringify({ cnpjCompleto: empresa.cnpj, anoCalendario: Number(anoCalendario) }),
      custoOperacao: CUSTO_OPERACAO,
      motivo: `Consultar última declaração DASN-SIMEI -- ano ${anoCalendario}`,
    });

    if (!resposta.sucesso) {
      throw new InternalServerErrorException('Não foi possível consultar a declaração no momento');
    }

    const itens = this.extrair(resposta.corpo);
    const resultado: Record<string, unknown> = { anoCalendario, declaracoes: [] as Record<string, unknown>[] };
    const declaracoes = resultado.declaracoes as Record<string, unknown>[];

    for (const item of itens) {
      const declaracao: Record<string, unknown> = { idDeclaracao: item.idDeclaracao, dataTransmissao: item.dataTransmissao, numeroRecibo: item.numeroRecibo };
      if (item.reciboPdfBase64) declaracao.reciboRef = await this.storage.armazenar(empresaId, ID_SERVICO_ULTIMA_DECLARACAO, item.reciboPdfBase64);
      declaracoes.push(declaracao);
    }

    const registro = await this.historico.salvar(empresaId, ID_SERVICO_ULTIMA_DECLARACAO, resultado);
    return { ...registro, resultado: await this.resolverArray(registro.resultado) };
  }

  /** `declaracoes` é um array -- resolve "*Ref" item por item, já que StorageHistoricoConsultasService.resolverRefs só olha o nível raiz. */
  private async resolverArray(resultado: Record<string, unknown>): Promise<Record<string, unknown>> {
    const declaracoes = (resultado.declaracoes as Record<string, unknown>[] | undefined) ?? [];
    const resolvidas = await Promise.all(declaracoes.map((d) => this.storage.resolverRefs(d)));
    return { ...resultado, declaracoes: resolvidas };
  }

  private extrair(corpo: unknown): Array<{ idDeclaracao: string | null; dataTransmissao: string | null; numeroRecibo: string | null; reciboPdfBase64: string | null }> {
    try {
      const corpoObj = corpo as { dados?: string };
      if (!corpoObj?.dados) return [];
      const parsed = JSON.parse(corpoObj.dados) as Array<{
        idDeclaracao?: string;
        dataTransmissao?: string;
        reciboEntrega?: { numeroRecibo?: string; recibo?: { pdf?: string } };
      }>;
      if (!Array.isArray(parsed)) return [];
      return parsed.map((item) => ({
        idDeclaracao: item.idDeclaracao ?? null,
        dataTransmissao: item.dataTransmissao ?? null,
        numeroRecibo: item.reciboEntrega?.numeroRecibo ?? null,
        reciboPdfBase64: item.reciboEntrega?.recibo?.pdf ?? null,
      }));
    } catch {
      return [];
    }
  }
}
