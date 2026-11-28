import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CLIENTES_REPOSITORIO, ClientesRepositorioPort } from '../../../clientes/aplicacao/portas/clientes-repositorio.port';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { montarXmlDps } from '../../dominio/montar-xml-dps';
import { NotaFiscalEmitida } from '../../dominio/nota-fiscal-emitida';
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

export interface CriarRascunhoNfseEntrada {
  empresaId: string;
  serie: string;
  codigoTributacaoNacional: string;
  dataCompetencia: string;
  valorServico: number;
  tomadorCnpj: string | null;
  tomadorCpf: string | null;
  tomadorNome: string | null;
  /** Se presente, sobrepõe tomadorCnpj/tomadorCpf/tomadorNome com o que estiver cadastrado em Clientes (snapshot). */
  tomadorClienteId?: string | null;
  /** Presente só quando este rascunho SUBSTITUI uma NFS-e anterior -- ver SubstituirNfseUseCase. */
  substituicao?: { notaAntigaId: string; chaveNfseSubstituida: string; codigoMotivo: string; descricaoMotivo?: string };
}

/**
 * Passos 1-6 da saga original (reserva número gapless -> monta DPS -> assina -> armazena
 * XML assinado -> persiste como rascunho). NUNCA debita crédito nem chama o ADN -- decisão
 * do usuário: emitir sempre cria o rascunho primeiro, transmitir (`TransmitirNfseUseCase`) é
 * sempre uma ação manual separada, mesmo com credenciamento ativo. Isso deixa o sistema útil
 * (relatório de apoio ao preenchimento manual no Portal Nacional) mesmo sem credenciamento.
 */
@Injectable()
export class CriarRascunhoNfseUseCase {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(CLIENTES_REPOSITORIO) private readonly clientesRepositorio: ClientesRepositorioPort,
    @Inject(EMPRESA_SERVICOS_FISCAIS_REPOSITORIO) private readonly servicosFiscaisRepositorio: EmpresaServicosFiscaisRepositorioPort,
    @Inject(SERIES_NUMERACAO_REPOSITORIO) private readonly seriesRepositorio: SeriesNumeracaoRepositorioPort,
    @Inject(NOTAS_FISCAIS_EMITIDAS_REPOSITORIO) private readonly notasEmitidasRepositorio: NotasFiscaisEmitidasRepositorioPort,
    private readonly assinadorXmlDps: AssinadorXmlDpsService,
    private readonly storage: StorageNfseEmitidaService,
    private readonly config: ConfigService,
  ) {}

  async executar(entrada: CriarRascunhoNfseEntrada): Promise<NotaFiscalEmitida> {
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

    // Tomador do cadastro de Clientes sobrepõe os campos digitados -- snapshot do cadastro
    // no momento da emissão, nunca referência viva (endereço do cliente pode mudar depois).
    let tomador = { cnpj: entrada.tomadorCnpj, cpf: entrada.tomadorCpf, nome: entrada.tomadorNome };
    let tomadorSnapshotEndereco: {
      email: string | null;
      cep: string | null;
      endereco: string | null;
      numero: string | null;
      complemento: string | null;
      bairro: string | null;
      cidade: string | null;
      estado: string | null;
    } = { email: null, cep: null, endereco: null, numero: null, complemento: null, bairro: null, cidade: null, estado: null };

    if (entrada.tomadorClienteId) {
      const cliente = await this.clientesRepositorio.obterPorId(entrada.tomadorClienteId);
      if (!cliente || cliente.empresaId !== entrada.empresaId) {
        throw new BadRequestException('Cliente (tomador) não encontrado');
      }
      const digitosDocumento = (cliente.documento ?? '').replace(/\D/g, '');
      tomador = {
        cnpj: digitosDocumento.length === 14 ? digitosDocumento : null,
        cpf: digitosDocumento.length === 11 ? digitosDocumento : null,
        nome: cliente.razaoSocial || cliente.nome,
      };
      tomadorSnapshotEndereco = {
        email: cliente.email,
        cep: cliente.cep,
        endereco: cliente.endereco,
        numero: cliente.numero,
        complemento: cliente.complemento,
        bairro: cliente.bairro,
        cidade: cliente.cidade,
        estado: cliente.estado,
      };
    }

    // Gapless -- reservado ANTES de montar/assinar, nunca reaproveitado mesmo se o resto
    // da criação do rascunho falhar (ver comentário de obter_proximo_numero_rps na migration).
    const numeroDps = await this.seriesRepositorio.obterProximoNumero(entrada.empresaId, entrada.serie);

    const ambienteAdn = this.config.get<string>('ADN_AMBIENTE') ?? 'producao_restrita';
    const dpsMontado = montarXmlDps(
      {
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
          regimeEspecialTributacao: empresa.regimeEspecialTributacao ?? '0',
          regimeApuracaoSimplesNacional: empresa.regimeApuracaoSimplesNacional,
        },
        tomador,
        substituicao: entrada.substituicao,
        servico: {
          codigoTributacaoNacional: servicoFiscal.codigoTributacaoNacional,
          descricao: servicoFiscal.descricao,
          aliquotaIss: servicoFiscal.aliquotaIss,
          valorServico: entrada.valorServico,
          tribIssqn: servicoFiscal.tribIssqn,
          tipoImunidadeIssqn: servicoFiscal.tipoImunidadeIssqn ?? undefined,
          tipoRetencaoIssqn: servicoFiscal.tipoRetencaoIssqn,
        },
      },
      empresa.regimeTributario,
    );

    const xmlAssinado = await this.assinadorXmlDps.assinar(entrada.empresaId, dpsMontado.idDps, dpsMontado.xml);
    const xmlDpsAssinadoRef = await this.storage.armazenar(entrada.empresaId, 'dps-assinado', xmlAssinado);

    // Guardado só pra relatório/conferência interna -- NÃO é transmitido na DPS (o Sistema
    // Nacional calcula o ISS devido, ver dominio/montar-xml-dps.ts).
    const valorIss = Math.round(entrada.valorServico * (servicoFiscal.aliquotaIss / 100) * 100) / 100;

    return this.notasEmitidasRepositorio.criar({
      empresaId: entrada.empresaId,
      serie: entrada.serie,
      numeroDps,
      idDps: dpsMontado.idDps,
      chaveAcesso: null,
      numeroNfse: null,
      situacao: 'rascunho',
      xmlDpsAssinadoRef,
      xmlNfseRef: null,
      errosTransmissao: null,
      tomadorCnpj: tomador.cnpj,
      tomadorCpf: tomador.cpf,
      tomadorNome: tomador.nome,
      tomadorClienteId: entrada.tomadorClienteId ?? null,
      tomadorEmail: tomadorSnapshotEndereco.email,
      tomadorCep: tomadorSnapshotEndereco.cep,
      tomadorEndereco: tomadorSnapshotEndereco.endereco,
      tomadorNumero: tomadorSnapshotEndereco.numero,
      tomadorComplemento: tomadorSnapshotEndereco.complemento,
      tomadorBairro: tomadorSnapshotEndereco.bairro,
      tomadorCidade: tomadorSnapshotEndereco.cidade,
      tomadorEstado: tomadorSnapshotEndereco.estado,
      codigoTributacaoNacional: servicoFiscal.codigoTributacaoNacional,
      dataCompetencia: entrada.dataCompetencia,
      valorServico: entrada.valorServico,
      valorIss,
      substituiNfseEmitidaId: entrada.substituicao?.notaAntigaId ?? null,
    });
  }
}
