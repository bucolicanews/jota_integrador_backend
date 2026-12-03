import { BadRequestException, ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { ExigirAssinaturaAtivaUseCase } from '../../../assinaturas/aplicacao/casos-de-uso/exigir-assinatura-ativa.usecase';
import { HISTORICO_CONSULTAS_SERVICO, HistoricoConsultasServicoPort, RegistroHistoricoConsulta } from '../../../serpro/aplicacao/portas/historico-consultas-servico.port';
import { VERIFICAR_ACESSO_SERPRO, VerificarAcessoSerproPort } from '../../../serpro/aplicacao/portas/verificar-acesso-serpro.port';
import { StorageHistoricoConsultasService } from '../../../serpro/infraestrutura/storage-historico-consultas.service';
import { ChamarServicoSerproComCreditoService } from './chamar-servico-serpro-com-credito.service';

const ID_SISTEMA_DASNSIMEI = 'DASNSIMEI';
const ID_SERVICO_TRANSMITIR = 'TRANSDECLARACAO151';
const CUSTO_OPERACAO = 'DASN_SIMEI';

export interface DadosDeclaracaoDasnSimei {
  valorReceitaComercio: number;
  valorReceitaServico: number;
  indicadorEmpregado: boolean;
}

/**
 * TRANSDECLARACAO151 (DASNSIMEI, funcionalidade Declarar -- confirmada contra a doc
 * oficial em 2026-12-02, apicenter.estaleiro.serpro.gov.br/.../dasnsimei/servicos/entregar_declaracao/).
 * AÇÃO IRREVERSÍVEL -- declaração anual real do MEI (DASN-SIMEI), mesma categoria de
 * TRANSDECLARACAO11/`TransmitirDeclaracaoPgdasdUseCase` (nunca testado contra o SERPRO,
 * confirmar no trial antes de qualquer empresa real). Diferente do PGDAS-D: não calcula
 * apuração nenhuma, os valores de receita vêm direto do formulário do usuário (a
 * declaração anual do MEI é auto-declaratória, sem apuração mensal por trás).
 */
@Injectable()
export class TransmitirDeclaracaoDasnSimeiUseCase {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(VERIFICAR_ACESSO_SERPRO) private readonly verificarAcesso: VerificarAcessoSerproPort,
    @Inject(HISTORICO_CONSULTAS_SERVICO) private readonly historico: HistoricoConsultasServicoPort,
    private readonly storage: StorageHistoricoConsultasService,
    private readonly exigirAssinaturaAtiva: ExigirAssinaturaAtivaUseCase,
    private readonly chamarServico: ChamarServicoSerproComCreditoService,
  ) {}

  async executar(empresaId: string, anoCalendario: string, declaracao: DadosDeclaracaoDasnSimei): Promise<RegistroHistoricoConsulta> {
    if (!/^\d{4}$/.test(anoCalendario)) {
      throw new BadRequestException('anoCalendario deve estar no formato AAAA');
    }

    const empresa = await this.empresasRepositorio.buscarPorId(empresaId);
    if (!empresa) throw new ForbiddenException('Empresa não encontrada');
    if (empresa.regimeTributario !== 'mei') {
      throw new BadRequestException('DASN-SIMEI só se aplica a empresas MEI');
    }

    const acesso = await this.verificarAcesso.possuiAcessoValido(empresaId);
    if (!acesso.valido) throw new ForbiddenException(acesso.motivo ?? 'Empresa sem acesso válido ao SERPRO');

    const planoId = await this.exigirAssinaturaAtiva.executar(empresaId);

    const resposta = await this.chamarServico.executar(empresa, planoId, {
      idSistema: ID_SISTEMA_DASNSIMEI,
      idServico: ID_SERVICO_TRANSMITIR,
      dados: JSON.stringify({ cnpjCompleto: empresa.cnpj, anoCalendario: Number(anoCalendario), declaracao }),
      custoOperacao: CUSTO_OPERACAO,
      motivo: `Transmitir declaração DASN-SIMEI -- ano ${anoCalendario}`,
      funcionalidade: 'Declarar',
    });

    if (!resposta.sucesso) {
      throw new BadRequestException('SERPRO rejeitou a transmissão da declaração -- confira os valores e tente novamente');
    }

    const extraido = this.extrair(resposta.corpo);

    const resultado: Record<string, unknown> = {
      anoCalendario,
      idDeclaracao: extraido.idDeclaracao,
      dataTransmissao: extraido.dataTransmissao,
      numeroRecibo: extraido.numeroRecibo,
      temExcesso: extraido.temExcesso,
      temMaed: extraido.temMaed,
    };
    if (extraido.reciboPdfBase64) resultado.reciboRef = await this.storage.armazenar(empresaId, ID_SERVICO_TRANSMITIR, extraido.reciboPdfBase64);
    if (extraido.excessoPdfBase64) resultado.excessoRef = await this.storage.armazenar(empresaId, ID_SERVICO_TRANSMITIR, extraido.excessoPdfBase64);
    if (extraido.maedNotificacaoPdfBase64) resultado.maedNotificacaoRef = await this.storage.armazenar(empresaId, ID_SERVICO_TRANSMITIR, extraido.maedNotificacaoPdfBase64);
    if (extraido.maedDarfPdfBase64) resultado.maedDarfRef = await this.storage.armazenar(empresaId, ID_SERVICO_TRANSMITIR, extraido.maedDarfPdfBase64);

    const registro = await this.historico.salvar(empresaId, ID_SERVICO_TRANSMITIR, resultado);
    return { ...registro, resultado: await this.storage.resolverRefs(registro.resultado) };
  }

  private extrair(corpo: unknown) {
    const vazio = {
      idDeclaracao: null as string | null,
      dataTransmissao: null as string | null,
      numeroRecibo: null as string | null,
      reciboPdfBase64: null as string | null,
      temExcesso: false,
      excessoPdfBase64: null as string | null,
      temMaed: false,
      maedNotificacaoPdfBase64: null as string | null,
      maedDarfPdfBase64: null as string | null,
    };
    try {
      const corpoObj = corpo as { dados?: string };
      if (!corpoObj?.dados) return vazio;
      const parsed = JSON.parse(corpoObj.dados) as {
        idDeclaracao?: string;
        dataTransmissao?: string;
        reciboEntrega?: { numeroRecibo?: string; recibo?: { pdf?: string } };
        excessoReceitaBruta?: { dasExcessoReceita?: { pdf?: string } };
        multaAtrasoEntrega?: { notificacaoMaed?: { pdf?: string }; darf?: { pdf?: string } };
      };
      return {
        idDeclaracao: parsed.idDeclaracao ?? null,
        dataTransmissao: parsed.dataTransmissao ?? null,
        numeroRecibo: parsed.reciboEntrega?.numeroRecibo ?? null,
        reciboPdfBase64: parsed.reciboEntrega?.recibo?.pdf ?? null,
        temExcesso: !!parsed.excessoReceitaBruta,
        excessoPdfBase64: parsed.excessoReceitaBruta?.dasExcessoReceita?.pdf ?? null,
        temMaed: !!parsed.multaAtrasoEntrega,
        maedNotificacaoPdfBase64: parsed.multaAtrasoEntrega?.notificacaoMaed?.pdf ?? null,
        maedDarfPdfBase64: parsed.multaAtrasoEntrega?.darf?.pdf ?? null,
      };
    } catch {
      return vazio;
    }
  }
}
