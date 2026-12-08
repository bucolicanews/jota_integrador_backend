import { Injectable } from '@nestjs/common';
import { AssinadorXmlDsigEnvelopedService, RSA_SHA256 } from '../../common/assinatura-xml/assinador-xmldsig-enveloped.service';

/**
 * Assinatura XML-DSig do DPS -- wrapper fino sobre AssinadorXmlDsigEnvelopedService com o
 * algoritmo RSA-SHA256/SHA256 (C14N, enveloped). Algoritmo e local exato de inserção do
 * elemento <Signature> dentro de infDPS NÃO estão confirmados campo a campo contra o manual
 * oficial (gov.br/nfse/.../documentacao-atual) -- SHA-256 é o padrão assumido (mais novo que
 * o SHA-1 histórico de NFe), mas nunca transmitir contra produção real sem validar a
 * assinatura resultante num ambiente de homologação primeiro.
 */
@Injectable()
export class AssinadorXmlDpsService {
  constructor(private readonly assinador: AssinadorXmlDsigEnvelopedService) {}

  async assinar(empresaId: string, idDps: string, xml: string): Promise<string> {
    return this.assinador.assinar(empresaId, idDps, xml, RSA_SHA256);
  }
}
