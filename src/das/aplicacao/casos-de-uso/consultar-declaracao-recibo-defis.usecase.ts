import { BadRequestException, ForbiddenException, Inject, Injectable, InternalServerErrorException } from '@nestjs/common';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { ExigirAssinaturaAtivaUseCase } from '../../../assinaturas/aplicacao/casos-de-uso/exigir-assinatura-ativa.usecase';
import { HISTORICO_CONSULTAS_SERVICO, HistoricoConsultasServicoPort, RegistroHistoricoConsulta } from '../../../serpro/aplicacao/portas/historico-consultas-servico.port';
import { VERIFICAR_ACESSO_SERPRO, VerificarAcessoSerproPort } from '../../../serpro/aplicacao/portas/verificar-acesso-serpro.port';
import { StorageHistoricoConsultasService } from '../../../serpro/infraestrutura/storage-historico-consultas.service';
import { ChamarServicoSerproComCreditoService } from './chamar-servico-serpro-com-credito.service';

const ID_SISTEMA_DEFIS = 'DEFIS';
const ID_SERVICO_DECLARACAO_RECIBO = 'CONSDECREC144';
const CUSTO_OPERACAO = 'DEFIS';

/**
 * CONSDECREC144 (DEFIS) -- recupera uma declaração específica já transmitida, pelo
 * `idDefis` (obtido via CONSDECLARACAO142 ou guardado na transmissão). Confirmado contra
 * a doc oficial 2026-12-05.
 */
@Injectable()
export class ConsultarDeclaracaoReciboDefisUseCase {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(VERIFICAR_ACESSO_SERPRO) private readonly verificarAcesso: VerificarAcessoSerproPort,
    @Inject(HISTORICO_CONSULTAS_SERVICO) private readonly historico: HistoricoConsultasServicoPort,
    private readonly storage: StorageHistoricoConsultasService,
    private readonly exigirAssinaturaAtiva: ExigirAssinaturaAtivaUseCase,
    private readonly chamarServico: ChamarServicoSerproComCreditoService,
  ) {}

  async executar(empresaId: string, idDefis: string): Promise<RegistroHistoricoConsulta> {
    if (!idDefis) {
      throw new BadRequestException('idDefis é obrigatório');
    }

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
      idServico: ID_SERVICO_DECLARACAO_RECIBO,
      dados: JSON.stringify({ idDefis }),
      custoOperacao: CUSTO_OPERACAO,
      motivo: `Consultar declaração DEFIS -- idDefis ${idDefis}`,
    });

    if (!resposta.sucesso) {
      throw new InternalServerErrorException('Não foi possível consultar a declaração DEFIS no momento');
    }

    const extraido = this.extrair(resposta.corpo);
    const resultado: Record<string, unknown> = { idDefis };
    if (extraido.reciboPdfBase64) resultado.reciboRef = await this.storage.armazenar(empresaId, ID_SERVICO_DECLARACAO_RECIBO, extraido.reciboPdfBase64);
    if (extraido.declaracaoPdfBase64) resultado.declaracaoRef = await this.storage.armazenar(empresaId, ID_SERVICO_DECLARACAO_RECIBO, extraido.declaracaoPdfBase64);

    const registro = await this.historico.salvar(empresaId, ID_SERVICO_DECLARACAO_RECIBO, resultado);
    return { ...registro, resultado: await this.storage.resolverRefs(registro.resultado) };
  }

  private extrair(corpo: unknown) {
    const vazio = { reciboPdfBase64: null as string | null, declaracaoPdfBase64: null as string | null };
    try {
      const corpoObj = corpo as { dados?: string };
      if (!corpoObj?.dados) return vazio;
      const parsed = JSON.parse(corpoObj.dados) as { recibo?: string; declaracao?: string };
      return {
        reciboPdfBase64: parsed.recibo ?? null,
        declaracaoPdfBase64: parsed.declaracao ?? null,
      };
    } catch {
      return vazio;
    }
  }
}
