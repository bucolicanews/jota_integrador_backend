import { BadRequestException, ForbiddenException, Inject, Injectable, InternalServerErrorException } from '@nestjs/common';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { ExigirAssinaturaAtivaUseCase } from '../../../assinaturas/aplicacao/casos-de-uso/exigir-assinatura-ativa.usecase';
import { HISTORICO_CONSULTAS_SERVICO, HistoricoConsultasServicoPort, RegistroHistoricoConsulta } from '../../../serpro/aplicacao/portas/historico-consultas-servico.port';
import { VERIFICAR_ACESSO_SERPRO, VerificarAcessoSerproPort } from '../../../serpro/aplicacao/portas/verificar-acesso-serpro.port';
import { StorageHistoricoConsultasService } from '../../../serpro/infraestrutura/storage-historico-consultas.service';
import { idsServicoParcelamentoMei, ProgramaParcelamentoMei } from '../../dominio/parcelamento-mei';
import { ChamarServicoSerproComCreditoService } from './chamar-servico-serpro-com-credito.service';

const CUSTO_OPERACAO = 'PARCELAMENTO_MEI_EMITIR';

/**
 * GERARDAS2x1 (funcionalidade Emitir -- confirmada contra a doc oficial em 2026-12-02,
 * mesma pegadinha de GERARDASPDF21/GERARDASCODBARRA22). Emite o DAS de UMA parcela do
 * parcelamento, sempre de novo (nunca cacheado) -- confirmado contra a doc oficial só
 * pra PARCMEI, os outros 3 programas presumem o mesmo shape.
 */
@Injectable()
export class GerarDasParcelamentoMeiUseCase {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(VERIFICAR_ACESSO_SERPRO) private readonly verificarAcesso: VerificarAcessoSerproPort,
    @Inject(HISTORICO_CONSULTAS_SERVICO) private readonly historico: HistoricoConsultasServicoPort,
    private readonly storage: StorageHistoricoConsultasService,
    private readonly exigirAssinaturaAtiva: ExigirAssinaturaAtivaUseCase,
    private readonly chamarServico: ChamarServicoSerproComCreditoService,
  ) {}

  async executar(empresaId: string, programa: ProgramaParcelamentoMei, parcelaParaEmitir: string): Promise<RegistroHistoricoConsulta> {
    if (!/^\d{6}$/.test(parcelaParaEmitir)) {
      throw new BadRequestException('parcelaParaEmitir deve estar no formato AAAAMM');
    }

    const empresa = await this.empresasRepositorio.buscarPorId(empresaId);
    if (!empresa) throw new ForbiddenException('Empresa não encontrada');
    if (empresa.regimeTributario !== 'mei') {
      throw new ForbiddenException('Parcelamento MEI só se aplica a empresas MEI');
    }

    const acesso = await this.verificarAcesso.possuiAcessoValido(empresaId);
    if (!acesso.valido) throw new ForbiddenException(acesso.motivo ?? 'Empresa sem acesso válido ao SERPRO');

    const planoId = await this.exigirAssinaturaAtiva.executar(empresaId);
    const idServico = idsServicoParcelamentoMei(programa).gerarDas;

    const resposta = await this.chamarServico.executar(empresa, planoId, {
      idSistema: programa,
      idServico,
      dados: JSON.stringify({ parcelaParaEmitir: Number(parcelaParaEmitir) }),
      custoOperacao: CUSTO_OPERACAO,
      motivo: `Emitir DAS de parcelamento -- ${programa}, parcela ${parcelaParaEmitir}`,
      funcionalidade: 'Emitir',
    });

    if (!resposta.sucesso) {
      throw new InternalServerErrorException('Não foi possível emitir o DAS da parcela no momento');
    }

    const pdfBase64 = this.extrairPdf(resposta.corpo);
    const resultado: Record<string, unknown> = { programa, parcelaParaEmitir };
    if (pdfBase64) resultado.documentoRef = await this.storage.armazenar(empresaId, idServico, pdfBase64);

    const registro = await this.historico.salvar(empresaId, idServico, resultado);
    return { ...registro, resultado: await this.storage.resolverRefs(registro.resultado) };
  }

  private extrairPdf(corpo: unknown): string | null {
    try {
      const corpoObj = corpo as { dados?: string };
      if (!corpoObj?.dados) return null;
      const parsed = JSON.parse(corpoObj.dados) as { docArrecadacaoPdfB64?: string };
      return parsed.docArrecadacaoPdfB64 ?? null;
    } catch {
      return null;
    }
  }
}
