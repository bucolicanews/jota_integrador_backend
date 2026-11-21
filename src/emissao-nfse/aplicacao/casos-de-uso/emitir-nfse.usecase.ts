import { BadRequestException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuditoriaService } from '../../../common/auditoria/auditoria.service';
import { CREDITOS_REPOSITORIO, CreditosRepositorioPort, SaldoInsuficienteError } from '../../../creditos/aplicacao/portas/creditos-repositorio.port';
import { EstornarCreditosUseCase } from '../../../creditos/aplicacao/casos-de-uso/estornar-creditos.usecase';
import { ObterPrecoServicoUseCase } from '../../../creditos/aplicacao/casos-de-uso/obter-preco-servico.usecase';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { parseXmlNfse } from '../../../notas-servico/dominio/parser-xml-nfse';
import { montarXmlDps } from '../../dominio/montar-xml-dps';
import { NotaFiscalEmitida } from '../../dominio/nota-fiscal-emitida';
import { AdnTransmissorClient } from '../../infraestrutura/adn-transmissor.client';
import { AssinadorXmlDpsService } from '../../infraestrutura/assinador-xml-dps.service';
import { StorageNfseEmitidaService } from '../../infraestrutura/storage-nfse-emitida.service';
import {
  EMPRESA_SERVICOS_FISCAIS_REPOSITORIO,
  EmpresaServicosFiscaisRepositorioPort,
} from '../portas/empresa-servicos-fiscais-repositorio.port';
import {
  NOTAS_FISCAIS_EMITIDAS_REPOSITORIO,
  NotasFiscaisEmitidasRepositorioPort,
} from '../portas/notas-fiscais-emitidas-repositorio.port';
import { SERIES_NUMERACAO_REPOSITORIO, SeriesNumeracaoRepositorioPort } from '../portas/series-numeracao-repositorio.port';

const CODIGO_SERVICO_PRECO = 'EMISSAO_NFSE';

export interface EmitirNfseEntrada {
  empresaId: string;
  serie: string;
  codigoTributacaoNacional: string;
  dataCompetencia: string;
  valorServico: number;
  tomadorCnpj: string | null;
  tomadorCpf: string | null;
  tomadorNome: string | null;
  /** Presente só quando esta emissão SUBSTITUI uma NFS-e anterior -- ver SubstituirNfseUseCase. */
  substituicao?: { chaveNfseSubstituida: string; codigoMotivo: string; descricaoMotivo?: string };
}

/**
 * Saga de emissão (Fase 7, ver plano): valida Modo B+dados fiscais -> reserva número gapless
 * (Fase 2) -> monta+assina o DPS (Fases 4/5) -> checa preço configurável (Fase 3; 0 = pula
 * débito) -> debita se >0 -> transmite à Sefin Nacional (Fase 6, SÍNCRONO -- resposta já
 * traz a NFS-e definitiva ou os erros, nunca protocolo pra consultar depois) -> estorna
 * crédito se a transmissão falhar -> persiste + audita. Mesmo princípio de saga de
 * `ChamarServicoSerproComCreditoService` (débito -> operação -> estorno-se-falhar), mas o
 * débito aqui usa `quantidadeCreditos` dinâmico (precos_servicos), não o catálogo fixo
 * `CUSTO_POR_OPERACAO` -- por isso chama `CREDITOS_REPOSITORIO.debitar` direto, não
 * `DebitarCreditosUseCase` (que exigiria `EMISSAO_NFSE` no catálogo fixo, o que quebraria a
 * decisão do usuário de preço configurável em runtime).
 */
@Injectable()
export class EmitirNfseUseCase {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(EMPRESA_SERVICOS_FISCAIS_REPOSITORIO) private readonly servicosFiscaisRepositorio: EmpresaServicosFiscaisRepositorioPort,
    @Inject(SERIES_NUMERACAO_REPOSITORIO) private readonly seriesRepositorio: SeriesNumeracaoRepositorioPort,
    @Inject(NOTAS_FISCAIS_EMITIDAS_REPOSITORIO) private readonly notasEmitidasRepositorio: NotasFiscaisEmitidasRepositorioPort,
    @Inject(CREDITOS_REPOSITORIO) private readonly creditosRepositorio: CreditosRepositorioPort,
    private readonly estornarCreditos: EstornarCreditosUseCase,
    private readonly obterPrecoServico: ObterPrecoServicoUseCase,
    private readonly assinadorXmlDps: AssinadorXmlDpsService,
    private readonly adnTransmissor: AdnTransmissorClient,
    private readonly storage: StorageNfseEmitidaService,
    private readonly auditoria: AuditoriaService,
    private readonly config: ConfigService,
  ) {}

  async executar(entrada: EmitirNfseEntrada): Promise<NotaFiscalEmitida> {
    const empresa = await this.empresasRepositorio.buscarPorId(entrada.empresaId);
    if (!empresa) {
      throw new NotFoundException('Empresa não encontrada');
    }
    if (empresa.modoAcessoSerpro !== 'certificado_proprio') {
      throw new BadRequestException(
        'Emissão de NFS-e na v1 exige empresa em Modo B (certificado próprio) -- Modo A (procuração) não suportado ainda',
      );
    }
    if (!empresa.inscricaoMunicipal || !empresa.codigoMunicipio) {
      throw new BadRequestException('Cadastre inscrição municipal e código do município da empresa antes de emitir NFS-e');
    }

    const servicoFiscal = await this.servicosFiscaisRepositorio.buscarPorCodigo(entrada.empresaId, entrada.codigoTributacaoNacional);
    if (!servicoFiscal) {
      throw new BadRequestException(`Serviço fiscal "${entrada.codigoTributacaoNacional}" não cadastrado pra esta empresa`);
    }

    // Gapless -- reservado ANTES de montar/assinar/transmitir, nunca reaproveitado mesmo se
    // o resto da saga falhar (ver comentário de obter_proximo_numero_rps na migration).
    const numeroDps = await this.seriesRepositorio.obterProximoNumero(entrada.empresaId, entrada.serie);

    const ambienteAdn = this.config.get<string>('ADN_AMBIENTE') ?? 'producao_restrita';
    const dpsMontado = montarXmlDps({
      empresaId: entrada.empresaId,
      serie: entrada.serie,
      numeroDps,
      tpAmb: ambienteAdn === 'producao' ? '1' : '2',
      dataCompetencia: entrada.dataCompetencia,
      prestador: {
        cnpj: empresa.tipoPessoa === 'fisica' ? null : empresa.cnpj,
        cpf: empresa.tipoPessoa === 'fisica' ? empresa.cnpj : null,
        inscricaoMunicipal: empresa.inscricaoMunicipal,
        codigoMunicipio: empresa.codigoMunicipio,
      },
      tomador: { cnpj: entrada.tomadorCnpj, cpf: entrada.tomadorCpf, nome: entrada.tomadorNome },
      substituicao: entrada.substituicao,
      servico: {
        codigoTributacaoNacional: servicoFiscal.codigoTributacaoNacional,
        descricao: servicoFiscal.descricao,
        aliquotaIss: servicoFiscal.aliquotaIss,
        valorServico: entrada.valorServico,
      },
    });

    const xmlAssinado = await this.assinadorXmlDps.assinar(entrada.empresaId, dpsMontado.idDps, dpsMontado.xml);
    const xmlDpsAssinadoRef = await this.storage.armazenar(entrada.empresaId, 'dps-assinado', xmlAssinado);

    const quantidadeCreditos = await this.obterPrecoServico.executar(CODIGO_SERVICO_PRECO);
    const precisaDebitar = quantidadeCreditos > 0 && empresa.tipo !== 'interna_plataforma';
    const motivoCredito = `Emissão NFS-e série ${entrada.serie} nº ${numeroDps}`;

    if (precisaDebitar) {
      try {
        await this.creditosRepositorio.debitar(empresa.contadorId, entrada.empresaId, CODIGO_SERVICO_PRECO, quantidadeCreditos, motivoCredito);
      } catch (erro) {
        if (erro instanceof SaldoInsuficienteError) {
          throw new ForbiddenException('Saldo de créditos insuficiente pra emitir NFS-e');
        }
        throw erro;
      }
    }

    const valorIss = Math.round(entrada.valorServico * (servicoFiscal.aliquotaIss / 100) * 100) / 100;
    const resultado = await this.adnTransmissor.transmitir(entrada.empresaId, xmlAssinado);

    if (!resultado.sucesso) {
      if (precisaDebitar) {
        await this.estornarCreditos.executar(empresa.contadorId, entrada.empresaId, quantidadeCreditos, `${motivoCredito} falhou na transmissão ao ADN`);
      }

      const notaFalha = await this.notasEmitidasRepositorio.criar({
        empresaId: entrada.empresaId,
        serie: entrada.serie,
        numeroDps,
        idDps: dpsMontado.idDps,
        chaveAcesso: null,
        numeroNfse: null,
        situacao: 'falha_transmissao',
        xmlDpsAssinadoRef,
        xmlNfseRef: null,
        errosTransmissao: resultado.erros ?? null,
        tomadorCnpj: entrada.tomadorCnpj,
        tomadorCpf: entrada.tomadorCpf,
        tomadorNome: entrada.tomadorNome,
        codigoTributacaoNacional: servicoFiscal.codigoTributacaoNacional,
        valorServico: entrada.valorServico,
        valorIss,
      });

      await this.auditoria.registrar({
        usuarioId: null,
        empresaId: entrada.empresaId,
        acao: 'EMITIR_NFSE_FALHA',
        recurso: `notas_fiscais_emitidas:${notaFalha.id}`,
        dadosNovos: { idDps: dpsMontado.idDps, erros: resultado.erros },
      });

      throw new BadRequestException({ message: 'Transmissão da NFS-e ao ADN falhou', erros: resultado.erros });
    }

    const nfseExtraida = parseXmlNfse(resultado.nfseXml!);
    const xmlNfseRef = await this.storage.armazenar(entrada.empresaId, 'nfse', resultado.nfseXml!);

    const notaEmitida = await this.notasEmitidasRepositorio.criar({
      empresaId: entrada.empresaId,
      serie: entrada.serie,
      numeroDps,
      idDps: dpsMontado.idDps,
      chaveAcesso: nfseExtraida.chaveAcesso,
      numeroNfse: nfseExtraida.numeroNfse,
      situacao: 'emitida',
      xmlDpsAssinadoRef,
      xmlNfseRef,
      errosTransmissao: null,
      tomadorCnpj: entrada.tomadorCnpj,
      tomadorCpf: entrada.tomadorCpf,
      tomadorNome: entrada.tomadorNome,
      codigoTributacaoNacional: servicoFiscal.codigoTributacaoNacional,
      valorServico: entrada.valorServico,
      valorIss,
    });

    await this.auditoria.registrar({
      usuarioId: null,
      empresaId: entrada.empresaId,
      acao: 'EMITIR_NFSE',
      recurso: `notas_fiscais_emitidas:${notaEmitida.id}`,
      dadosNovos: { chaveAcesso: notaEmitida.chaveAcesso, numeroNfse: notaEmitida.numeroNfse, valorServico: entrada.valorServico },
    });

    return notaEmitida;
  }
}
