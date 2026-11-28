import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuditoriaService } from '../../../common/auditoria/auditoria.service';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { CodigoMotivoCancelamento, montarXmlEventoCancelamento } from '../../dominio/evento-cancelamento';
import { AdnTransmissorClient } from '../../infraestrutura/adn-transmissor.client';
import { AssinadorXmlDpsService } from '../../infraestrutura/assinador-xml-dps.service';
import { NOTAS_FISCAIS_EMITIDAS_REPOSITORIO, NotasFiscaisEmitidasRepositorioPort } from '../portas/notas-fiscais-emitidas-repositorio.port';

/**
 * Evento de cancelamento (e101101) -- ver pendência em `dominio/evento-cancelamento.ts` e
 * `adn-transmissor.client.ts::transmitirEvento` (layout/endpoint não confirmados contra o
 * manual oficial). Só cancela nota com situacao='emitida' -- falha_transmissao já não chegou
 * a existir pro ADN (nada pra cancelar lá), cancelada/substituida já são estado final.
 */
@Injectable()
export class CancelarNfseUseCase {
  constructor(
    @Inject(NOTAS_FISCAIS_EMITIDAS_REPOSITORIO) private readonly notasEmitidasRepositorio: NotasFiscaisEmitidasRepositorioPort,
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    private readonly assinadorXmlDps: AssinadorXmlDpsService,
    private readonly adnTransmissor: AdnTransmissorClient,
    private readonly auditoria: AuditoriaService,
    private readonly config: ConfigService,
  ) {}

  async executar(
    notaId: string,
    empresaId: string,
    codigoMotivo: CodigoMotivoCancelamento,
    motivo: string,
    usuarioId: string,
  ): Promise<void> {
    const nota = await this.notasEmitidasRepositorio.buscarPorId(notaId, empresaId);
    if (!nota) {
      throw new NotFoundException('NFS-e emitida não encontrada');
    }
    if (nota.situacao !== 'emitida') {
      throw new BadRequestException(`Só é possível cancelar NFS-e com situação "emitida" (atual: "${nota.situacao}")`);
    }
    if (!nota.chaveAcesso) {
      throw new BadRequestException('NFS-e sem chave de acesso -- inconsistência, não é possível cancelar');
    }

    const empresa = await this.empresasRepositorio.buscarPorId(empresaId);
    if (!empresa) {
      throw new NotFoundException('Empresa não encontrada');
    }

    const ambienteAdn = this.config.get<string>('ADN_AMBIENTE') ?? 'producao_restrita';
    const evento = montarXmlEventoCancelamento({
      chaveAcesso: nota.chaveAcesso,
      cnpjAutor: empresa.cnpj,
      nPedRegEvento: 1,
      codigoMotivo,
      descricaoMotivo: motivo,
      tpAmb: ambienteAdn === 'producao' ? '1' : '2',
    });

    const xmlAssinado = await this.assinadorXmlDps.assinar(empresaId, evento.idPedRegEvento, evento.xml);
    const resultado = await this.adnTransmissor.transmitirEvento(empresaId, nota.chaveAcesso, xmlAssinado);

    if (!resultado.sucesso) {
      throw new BadRequestException({ message: 'Cancelamento da NFS-e no ADN falhou', erros: resultado.erros });
    }

    await this.notasEmitidasRepositorio.marcarCanceladaOuSubstituida(notaId, 'cancelada', null);

    await this.auditoria.registrar({
      usuarioId,
      empresaId,
      acao: 'CANCELAR_NFSE',
      recurso: `notas_fiscais_emitidas:${notaId}`,
      dadosNovos: { chaveAcesso: nota.chaveAcesso, motivo },
    });
  }
}
