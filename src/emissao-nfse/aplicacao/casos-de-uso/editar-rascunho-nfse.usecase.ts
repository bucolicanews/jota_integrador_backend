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
import { resolverTomador } from './resolver-tomador.helper';

export interface EditarRascunhoNfseEntrada {
  codigoTributacaoNacional: string;
  dataCompetencia: string;
  valorServico: number;
  tomadorCnpj: string | null;
  tomadorCpf: string | null;
  tomadorNome: string | null;
  tomadorClienteId?: string | null;
}

/**
 * Re-monta e re-assina o DPS de um rascunho já criado -- série e número NUNCA mudam (a
 * numeração gapless já foi reservada em `CriarRascunhoNfseUseCase`, reservar de novo
 * duplicaria/perderia um número à toa). `idDps` também não muda (não depende de
 * tomador/valor/serviço, só de prestador+serie+numero, que ficam fixos).
 *
 * Só permitido sobre nota em 'rascunho' ou 'falha_transmissao' -- nunca sobre uma já
 * 'emitida' no governo (isso exigiria cancelamento/substituição formal, não uma edição
 * silenciosa). Editar sempre volta a situação pra 'rascunho' e limpa erros de transmissão
 * anteriores (o conteúdo mudou, a causa da falha anterior pode não existir mais).
 *
 * LIMITAÇÃO CONHECIDA: rascunho de substituição (nasceu de `SubstituirNfseUseCase`, tem
 * `substituiNfseEmitidaId`) não pode ser editado aqui -- o motivo/descrição da
 * substituição (`infDPS/subst/cMotivo`/`xMotivo`) não fica persistido na nota pra
 * reconstruir o XML de novo. Cancelar e recriar a substituição, se precisar corrigir.
 */
@Injectable()
export class EditarRascunhoNfseUseCase {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(CLIENTES_REPOSITORIO) private readonly clientesRepositorio: ClientesRepositorioPort,
    @Inject(EMPRESA_SERVICOS_FISCAIS_REPOSITORIO) private readonly servicosFiscaisRepositorio: EmpresaServicosFiscaisRepositorioPort,
    @Inject(NOTAS_FISCAIS_EMITIDAS_REPOSITORIO) private readonly notasEmitidasRepositorio: NotasFiscaisEmitidasRepositorioPort,
    private readonly assinadorXmlDps: AssinadorXmlDpsService,
    private readonly storage: StorageNfseEmitidaService,
    private readonly config: ConfigService,
  ) {}

  async executar(notaId: string, empresaId: string, entrada: EditarRascunhoNfseEntrada): Promise<NotaFiscalEmitida> {
    const nota = await this.notasEmitidasRepositorio.buscarPorId(notaId, empresaId);
    if (!nota) {
      throw new NotFoundException('NFS-e emitida não encontrada');
    }
    if (nota.situacao !== 'rascunho' && nota.situacao !== 'falha_transmissao') {
      throw new BadRequestException(`Só é possível editar NFS-e em "rascunho" ou "falha_transmissao" (atual: "${nota.situacao}")`);
    }
    if (nota.substituiNfseEmitidaId) {
      throw new BadRequestException('Rascunho de substituição não pode ser editado -- cancele e gere a substituição de novo');
    }

    const empresa = await this.empresasRepositorio.buscarPorId(empresaId);
    if (!empresa) {
      throw new NotFoundException('Empresa não encontrada');
    }

    const servicoFiscal = await this.servicosFiscaisRepositorio.buscarPorCodigo(empresaId, entrada.codigoTributacaoNacional);
    if (!servicoFiscal) {
      throw new BadRequestException(`Serviço fiscal "${entrada.codigoTributacaoNacional}" não cadastrado pra esta empresa`);
    }

    const { tomador, snapshotEndereco } = await resolverTomador(this.clientesRepositorio, empresaId, entrada);

    const ambienteAdn = this.config.get<string>('ADN_AMBIENTE') ?? 'producao_restrita';
    const dpsMontado = montarXmlDps(
      {
        empresaId,
        serie: nota.serie,
        numeroDps: nota.numeroDps,
        tpAmb: ambienteAdn === 'producao' ? '1' : '2',
        dataCompetencia: entrada.dataCompetencia,
        prestador: {
          cnpj: empresa.tipoPessoa === 'fisica' ? null : empresa.cnpj,
          cpf: empresa.tipoPessoa === 'fisica' ? empresa.cnpj : null,
          inscricaoMunicipal: empresa.inscricaoMunicipal ?? '',
          codigoMunicipio: empresa.codigoMunicipio ?? '',
          regimeEspecialTributacao: empresa.regimeEspecialTributacao ?? '0',
          regimeApuracaoSimplesNacional: empresa.regimeApuracaoSimplesNacional,
        },
        tomador,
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

    const xmlAssinado = await this.assinadorXmlDps.assinar(empresaId, dpsMontado.idDps, dpsMontado.xml);
    const xmlDpsAssinadoRef = await this.storage.armazenar(empresaId, 'dps-assinado', xmlAssinado);

    const valorIss = Math.round(entrada.valorServico * (servicoFiscal.aliquotaIss / 100) * 100) / 100;

    return this.notasEmitidasRepositorio.atualizarRascunho(notaId, {
      idDps: dpsMontado.idDps,
      xmlDpsAssinadoRef,
      tomadorCnpj: tomador.cnpj,
      tomadorCpf: tomador.cpf,
      tomadorNome: tomador.nome,
      tomadorClienteId: entrada.tomadorClienteId ?? null,
      tomadorEmail: snapshotEndereco.email,
      tomadorCep: snapshotEndereco.cep,
      tomadorEndereco: snapshotEndereco.endereco,
      tomadorNumero: snapshotEndereco.numero,
      tomadorComplemento: snapshotEndereco.complemento,
      tomadorBairro: snapshotEndereco.bairro,
      tomadorCidade: snapshotEndereco.cidade,
      tomadorEstado: snapshotEndereco.estado,
      codigoTributacaoNacional: servicoFiscal.codigoTributacaoNacional,
      dataCompetencia: entrada.dataCompetencia,
      valorServico: entrada.valorServico,
      valorIss,
    });
  }
}
