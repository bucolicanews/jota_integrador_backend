import { BadRequestException, ForbiddenException, Inject, Injectable, InternalServerErrorException } from '@nestjs/common';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { ExigirAssinaturaAtivaUseCase } from '../../../assinaturas/aplicacao/casos-de-uso/exigir-assinatura-ativa.usecase';
import { HISTORICO_CONSULTAS_SERVICO, HistoricoConsultasServicoPort, RegistroHistoricoConsulta } from '../../../serpro/aplicacao/portas/historico-consultas-servico.port';
import { VERIFICAR_ACESSO_SERPRO, VerificarAcessoSerproPort } from '../../../serpro/aplicacao/portas/verificar-acesso-serpro.port';
import { StorageHistoricoConsultasService } from '../../../serpro/infraestrutura/storage-historico-consultas.service';
import { DadosPeriodoDctfweb, montarDadosPeriodoDctfweb, validarPeriodoDctfweb } from '../../dominio/dctfweb';
import { ChamarServicoSerproComCreditoService } from './chamar-servico-serpro-com-credito.service';

const ID_SISTEMA_DCTFWEB = 'DCTFWEB';
const ID_SERVICO_DECLARACAO_COMPLETA = 'CONSDECCOMPLETA33';
const CUSTO_OPERACAO = 'DCTFWEB';

/**
 * CONSDECCOMPLETA33 (DCTFWEB) -- relatório completo de uma declaração já transmitida,
 * por categoria/ano/mês de apuração. Confirmado contra a doc oficial em 2026-12-08.
 */
@Injectable()
export class ConsultarDeclaracaoCompletaDctfwebUseCase {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(VERIFICAR_ACESSO_SERPRO) private readonly verificarAcesso: VerificarAcessoSerproPort,
    @Inject(HISTORICO_CONSULTAS_SERVICO) private readonly historico: HistoricoConsultasServicoPort,
    private readonly storage: StorageHistoricoConsultasService,
    private readonly exigirAssinaturaAtiva: ExigirAssinaturaAtivaUseCase,
    private readonly chamarServico: ChamarServicoSerproComCreditoService,
  ) {}

  async executar(empresaId: string, dados: DadosPeriodoDctfweb): Promise<RegistroHistoricoConsulta> {
    try {
      validarPeriodoDctfweb(dados);
    } catch (erro) {
      throw new BadRequestException((erro as Error).message);
    }

    const empresa = await this.empresasRepositorio.buscarPorId(empresaId);
    if (!empresa) throw new ForbiddenException('Empresa não encontrada');

    const acesso = await this.verificarAcesso.possuiAcessoValido(empresaId);
    if (!acesso.valido) throw new ForbiddenException(acesso.motivo ?? 'Empresa sem acesso válido ao SERPRO');

    const planoId = await this.exigirAssinaturaAtiva.executar(empresaId);

    const resposta = await this.chamarServico.executar(empresa, planoId, {
      idSistema: ID_SISTEMA_DCTFWEB,
      idServico: ID_SERVICO_DECLARACAO_COMPLETA,
      dados: JSON.stringify(montarDadosPeriodoDctfweb(dados)),
      custoOperacao: CUSTO_OPERACAO,
      motivo: `Consultar declaração completa DCTFWEB -- ${dados.anoPA}/${dados.mesPA ?? '13º'}`,
    });

    if (!resposta.sucesso) {
      throw new InternalServerErrorException('Não foi possível consultar a declaração completa DCTFWEB no momento');
    }

    const pdfBase64 = this.extrairPdf(resposta.corpo);
    const resultado: Record<string, unknown> = { anoPA: dados.anoPA, mesPA: dados.mesPA ?? null, categoria: dados.categoria };
    if (pdfBase64) resultado.declaracaoCompletaRef = await this.storage.armazenar(empresaId, ID_SERVICO_DECLARACAO_COMPLETA, pdfBase64, 'pdf');

    const registro = await this.historico.salvar(empresaId, ID_SERVICO_DECLARACAO_COMPLETA, resultado);
    return { ...registro, resultado: await this.storage.resolverRefs(registro.resultado) };
  }

  private extrairPdf(corpo: unknown): string | null {
    try {
      const corpoObj = corpo as { dados?: string };
      if (!corpoObj?.dados) return null;
      const parsed = JSON.parse(corpoObj.dados) as { PDFByteArrayBase64?: string };
      return parsed.PDFByteArrayBase64 ?? null;
    } catch {
      return null;
    }
  }
}
