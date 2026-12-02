import { ForbiddenException, Inject, Injectable, InternalServerErrorException } from '@nestjs/common';
import { ExigirAssinaturaAtivaUseCase } from '../../../assinaturas/aplicacao/casos-de-uso/exigir-assinatura-ativa.usecase';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { HISTORICO_CONSULTAS_SERVICO, HistoricoConsultasServicoPort, RegistroHistoricoConsulta } from '../../../serpro/aplicacao/portas/historico-consultas-servico.port';
import { VERIFICAR_ACESSO_SERPRO, VerificarAcessoSerproPort } from '../../../serpro/aplicacao/portas/verificar-acesso-serpro.port';
import { ChamarServicoSerproComCreditoService } from './chamar-servico-serpro-com-credito.service';

const ID_SISTEMA_PAGTOWEB = 'PAGTOWEB';
const ID_SERVICO_CONTAR_DOCUMENTOS = 'CONTACONSDOCARRPG73';
const CUSTO_OPERACAO = 'CONSULTA_PAGAMENTO_DAS';

export interface FiltroDocumentosArrecadacao {
  dataInicio?: string;
  dataFim?: string;
  codigoReceitaLista?: string[];
  numeroDocumentoLista?: string[];
}

/**
 * CONTACONSDOCARRPG73 (PAGTOWEB, funcionalidade Consultar -- default). PAGTOWEB já tem
 * histórico real de rejeitar payload da doc oficial (ver aviso em
 * `emitir-comprovante-arrecadacao.usecase.ts`) -- mesma desconfiança aqui.
 *
 * Nome exato do campo de contagem na resposta NÃO confirmado na doc oficial (só "retorna
 * a contagem de documentos") -- devolve o `dados` já parseado cru pro chamador decidir,
 * em vez de arriscar um nome de campo errado. Ajustar pra um shape tipado assim que a
 * primeira chamada real contra o trial mostrar o formato de verdade.
 */
@Injectable()
export class ContarDocumentosArrecadacaoUseCase {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(VERIFICAR_ACESSO_SERPRO) private readonly verificarAcesso: VerificarAcessoSerproPort,
    @Inject(HISTORICO_CONSULTAS_SERVICO) private readonly historico: HistoricoConsultasServicoPort,
    private readonly exigirAssinaturaAtiva: ExigirAssinaturaAtivaUseCase,
    private readonly chamarServico: ChamarServicoSerproComCreditoService,
  ) {}

  async executar(empresaId: string, filtro: FiltroDocumentosArrecadacao): Promise<RegistroHistoricoConsulta> {
    const empresa = await this.empresasRepositorio.buscarPorId(empresaId);
    if (!empresa) throw new ForbiddenException('Empresa não encontrada');

    const acesso = await this.verificarAcesso.possuiAcessoValido(empresaId);
    if (!acesso.valido) throw new ForbiddenException(acesso.motivo ?? 'Empresa sem acesso válido ao SERPRO');

    const planoId = await this.exigirAssinaturaAtiva.executar(empresaId);

    const dados: Record<string, unknown> = {};
    if (filtro.dataInicio && filtro.dataFim) {
      dados.intervaloDataArrecadacao = { dataInicial: filtro.dataInicio, dataFinal: filtro.dataFim };
    }
    if (filtro.codigoReceitaLista?.length) dados.codigoReceitaLista = filtro.codigoReceitaLista;
    if (filtro.numeroDocumentoLista?.length) dados.numeroDocumentoLista = filtro.numeroDocumentoLista;

    const resposta = await this.chamarServico.executar(empresa, planoId, {
      idSistema: ID_SISTEMA_PAGTOWEB,
      idServico: ID_SERVICO_CONTAR_DOCUMENTOS,
      dados: JSON.stringify(dados),
      custoOperacao: CUSTO_OPERACAO,
      motivo: `Contar documentos de arrecadação -- empresa ${empresaId}`,
    });

    if (!resposta.sucesso) {
      throw new InternalServerErrorException('Não foi possível contar os documentos no momento');
    }

    const quantidade = this.extrair(resposta.corpo);
    return this.historico.salvar(empresaId, ID_SERVICO_CONTAR_DOCUMENTOS, { dataInicio: filtro.dataInicio ?? null, dataFim: filtro.dataFim ?? null, quantidade });
  }

  private extrair(corpo: unknown): unknown {
    try {
      const corpoObj = corpo as { dados?: string };
      if (!corpoObj?.dados) return null;
      return JSON.parse(corpoObj.dados);
    } catch {
      return null;
    }
  }
}
