import { BadRequestException, ForbiddenException, Inject, Injectable, InternalServerErrorException } from '@nestjs/common';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { ExigirAssinaturaAtivaUseCase } from '../../../assinaturas/aplicacao/casos-de-uso/exigir-assinatura-ativa.usecase';
import { HISTORICO_CONSULTAS_SERVICO, HistoricoConsultasServicoPort, RegistroHistoricoConsulta } from '../../../serpro/aplicacao/portas/historico-consultas-servico.port';
import { VERIFICAR_ACESSO_SERPRO, VerificarAcessoSerproPort } from '../../../serpro/aplicacao/portas/verificar-acesso-serpro.port';
import { StorageHistoricoConsultasService } from '../../../serpro/infraestrutura/storage-historico-consultas.service';
import { ChamarServicoSerproComCreditoService } from './chamar-servico-serpro-com-credito.service';

const ID_SISTEMA_DASNSIMEI = 'DASNSIMEI';
const ID_SERVICO_EMITIR_EXCESSO = 'GERARDASEXCESSO153';
const CUSTO_OPERACAO = 'DASN_SIMEI';

/**
 * GERARDASEXCESSO153 (DASNSIMEI, funcionalidade Emitir -- confirmada contra a doc oficial
 * em 2026-12-02). A doc oficial marca explicitamente "ainda não disponível pra
 * contratação, pode sofrer alterações" -- trate com MAIS desconfiança que os outros 2
 * serviços de DASNSIMEI, nem o shape de request/response está estabilizado do lado do
 * SERPRO ainda.
 */
@Injectable()
export class EmitirDasExcessoDasnSimeiUseCase {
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
      throw new BadRequestException('Emissão de DAS de excesso só se aplica a empresas MEI');
    }

    const acesso = await this.verificarAcesso.possuiAcessoValido(empresaId);
    if (!acesso.valido) throw new ForbiddenException(acesso.motivo ?? 'Empresa sem acesso válido ao SERPRO');

    const planoId = await this.exigirAssinaturaAtiva.executar(empresaId);

    const resposta = await this.chamarServico.executar(empresa, planoId, {
      idSistema: ID_SISTEMA_DASNSIMEI,
      idServico: ID_SERVICO_EMITIR_EXCESSO,
      dados: JSON.stringify({ cnpjCompleto: empresa.cnpj, anoCalendario: Number(anoCalendario) }),
      custoOperacao: CUSTO_OPERACAO,
      motivo: `Emitir DAS de excesso (DASN-SIMEI) -- ano ${anoCalendario}`,
      funcionalidade: 'Emitir',
    });

    if (!resposta.sucesso) {
      throw new InternalServerErrorException('Não foi possível emitir o DAS de excesso no momento');
    }

    const extraido = this.extrair(resposta.corpo);
    const resultado: Record<string, unknown> = {
      anoCalendario,
      periodoApuracao: extraido.periodoApuracao,
      numeroDocumento: extraido.numeroDocumento,
      dataVencimento: extraido.dataVencimento,
      valorTotal: extraido.valorTotal,
    };
    if (extraido.pdfBase64) resultado.documentoRef = await this.storage.armazenar(empresaId, ID_SERVICO_EMITIR_EXCESSO, extraido.pdfBase64);

    const registro = await this.historico.salvar(empresaId, ID_SERVICO_EMITIR_EXCESSO, resultado);
    return { ...registro, resultado: await this.storage.resolverRefs(registro.resultado) };
  }

  private extrair(corpo: unknown) {
    const vazio = { periodoApuracao: null as string | null, numeroDocumento: null as string | null, dataVencimento: null as string | null, valorTotal: null as number | null, pdfBase64: null as string | null };
    try {
      const corpoObj = corpo as { dados?: string };
      if (!corpoObj?.dados) return vazio;
      const parsed = JSON.parse(corpoObj.dados) as {
        periodoApuracao?: string;
        numeroDocumento?: string;
        dataVencimento?: string;
        valores?: { valorTotal?: number };
        documento?: { pdf?: string };
      };
      return {
        periodoApuracao: parsed.periodoApuracao ?? null,
        numeroDocumento: parsed.numeroDocumento ?? null,
        dataVencimento: parsed.dataVencimento ?? null,
        valorTotal: parsed.valores?.valorTotal ?? null,
        pdfBase64: parsed.documento?.pdf ?? null,
      };
    } catch {
      return vazio;
    }
  }
}
