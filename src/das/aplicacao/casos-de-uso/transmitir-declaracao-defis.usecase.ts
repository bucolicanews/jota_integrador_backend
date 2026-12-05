import { BadRequestException, ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { ExigirAssinaturaAtivaUseCase } from '../../../assinaturas/aplicacao/casos-de-uso/exigir-assinatura-ativa.usecase';
import { HISTORICO_CONSULTAS_SERVICO, HistoricoConsultasServicoPort, RegistroHistoricoConsulta } from '../../../serpro/aplicacao/portas/historico-consultas-servico.port';
import { VERIFICAR_ACESSO_SERPRO, VerificarAcessoSerproPort } from '../../../serpro/aplicacao/portas/verificar-acesso-serpro.port';
import { StorageHistoricoConsultasService } from '../../../serpro/infraestrutura/storage-historico-consultas.service';
import { EmpresaDefisDto, NaoOptanteDefisDto, SituacaoEspecialDefisDto } from '../../apresentacao/dto/transmitir-declaracao-defis.dto';
import { ChamarServicoSerproComCreditoService } from './chamar-servico-serpro-com-credito.service';

const ID_SISTEMA_DEFIS = 'DEFIS';
const ID_SERVICO_TRANSMITIR = 'TRANSDECLARACAO141';
const CUSTO_OPERACAO = 'DEFIS';

export interface DadosDeclaracaoDefis {
  situacaoEspecial?: SituacaoEspecialDefisDto;
  inatividade?: number;
  empresa: EmpresaDefisDto;
  naoOptante?: NaoOptanteDefisDto;
}

/**
 * TRANSDECLARACAO141 (DEFIS -- declaração sócio-econômica e fiscal do Simples Nacional,
 * ME/EPP, NUNCA MEI -- confirmada contra a doc oficial em 2026-12-05,
 * apicenter.estaleiro.serpro.gov.br/.../integra-sn/defis/servicos/entregar_entrada/).
 * AÇÃO IRREVERSÍVEL -- declaração fiscal real, mesma categoria de
 * TRANSDECLARACAO11/TRANSDECLARACAO151. NUNCA testado contra o SERPRO (trial) ainda --
 * confirmar formato antes de liberar pra empresa real, igual já feito com GERARDASPDF21.
 */
@Injectable()
export class TransmitirDeclaracaoDefisUseCase {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(VERIFICAR_ACESSO_SERPRO) private readonly verificarAcesso: VerificarAcessoSerproPort,
    @Inject(HISTORICO_CONSULTAS_SERVICO) private readonly historico: HistoricoConsultasServicoPort,
    private readonly storage: StorageHistoricoConsultasService,
    private readonly exigirAssinaturaAtiva: ExigirAssinaturaAtivaUseCase,
    private readonly chamarServico: ChamarServicoSerproComCreditoService,
  ) {}

  async executar(empresaId: string, anoCalendario: string, declaracao: DadosDeclaracaoDefis): Promise<RegistroHistoricoConsulta> {
    if (!/^\d{4}$/.test(anoCalendario)) {
      throw new BadRequestException('anoCalendario deve estar no formato AAAA');
    }

    const empresa = await this.empresasRepositorio.buscarPorId(empresaId);
    if (!empresa) throw new ForbiddenException('Empresa não encontrada');
    if (empresa.regimeTributario !== 'simples_nacional') {
      throw new BadRequestException('DEFIS só se aplica a empresas do Simples Nacional (ME/EPP) -- MEI usa DASN-SIMEI');
    }

    const acesso = await this.verificarAcesso.possuiAcessoValido(empresaId);
    if (!acesso.valido) throw new ForbiddenException(acesso.motivo ?? 'Empresa sem acesso válido ao SERPRO');

    const planoId = await this.exigirAssinaturaAtiva.executar(empresaId);

    const dados: Record<string, unknown> = {
      ano: Number(anoCalendario),
      empresa: declaracao.empresa,
    };
    if (declaracao.situacaoEspecial) dados.situacaoEspecial = declaracao.situacaoEspecial;
    if (declaracao.inatividade !== undefined) dados.inatividade = declaracao.inatividade;
    if (declaracao.naoOptante) dados.naoOptante = declaracao.naoOptante;

    const resposta = await this.chamarServico.executar(empresa, planoId, {
      idSistema: ID_SISTEMA_DEFIS,
      idServico: ID_SERVICO_TRANSMITIR,
      dados: JSON.stringify(dados),
      custoOperacao: CUSTO_OPERACAO,
      motivo: `Transmitir declaração DEFIS -- ano ${anoCalendario}`,
      funcionalidade: 'Declarar',
    });

    if (!resposta.sucesso) {
      throw new BadRequestException('SERPRO rejeitou a transmissão da declaração -- confira os valores e tente novamente');
    }

    const extraido = this.extrair(resposta.corpo);
    const resultado: Record<string, unknown> = { anoCalendario, idDefis: extraido.idDefis };
    if (extraido.declaracaoPdfBase64) resultado.declaracaoRef = await this.storage.armazenar(empresaId, ID_SERVICO_TRANSMITIR, extraido.declaracaoPdfBase64);
    if (extraido.reciboPdfBase64) resultado.reciboRef = await this.storage.armazenar(empresaId, ID_SERVICO_TRANSMITIR, extraido.reciboPdfBase64);

    const registro = await this.historico.salvar(empresaId, ID_SERVICO_TRANSMITIR, resultado);
    return { ...registro, resultado: await this.storage.resolverRefs(registro.resultado) };
  }

  /** Resposta: `dados` = objeto SaidaEntregar (idDefis + declaracaoPdf/reciboPdf em base64, não um array -- diferente das 3 consultas). */
  private extrair(corpo: unknown) {
    const vazio = { idDefis: null as string | null, declaracaoPdfBase64: null as string | null, reciboPdfBase64: null as string | null };
    try {
      const corpoObj = corpo as { dados?: string };
      if (!corpoObj?.dados) return vazio;
      const parsed = JSON.parse(corpoObj.dados) as { idDefis?: string; declaracaoPdf?: string; reciboPdf?: string };
      return {
        idDefis: parsed.idDefis ?? null,
        declaracaoPdfBase64: parsed.declaracaoPdf ?? null,
        reciboPdfBase64: parsed.reciboPdf ?? null,
      };
    } catch {
      return vazio;
    }
  }
}
