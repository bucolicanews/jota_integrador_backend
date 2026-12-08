import * as https from 'node:https';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { extrairNoXmlOuEscapado } from './soap-resposta.util';

type AmbienteSefazDfe = 'homologacao' | 'producao';

/** Mesmo princípio de ambiente de distribuicao-dfe-sefaz.client.ts -- default homologação. */
const BASE_RECEPCAO_EVENTO: Record<AmbienteSefazDfe, { hostname: string; path: string }> = {
  producao: { hostname: 'www.nfe.fazenda.gov.br', path: '/NFeRecepcaoEvento4/NFeRecepcaoEvento4.asmx' },
  // "hom1", NUNCA "hom" -- ver confiar-ca-adicional-sefaz.ts.
  homologacao: { hostname: 'hom1.nfe.fazenda.gov.br', path: '/NFeRecepcaoEvento4/NFeRecepcaoEvento4.asmx' },
};

export interface ResultadoRecepcaoEvento {
  cStat: number;
  xMotivo: string;
  protocolo: string | null;
}

function montarEnvelopeEvento(xmlEventoAssinado: string): string {
  return (
    '<?xml version="1.0" encoding="utf-8"?>' +
    '<soap12:Envelope xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns:soap12="http://www.w3.org/2003/05/soap-envelope">' +
    '<soap12:Body>' +
    '<nfeRecepcaoEvento xmlns="http://www.portalfiscal.inf.br/nfe/wsdl/NFeRecepcaoEvento4">' +
    `<nfeDadosMsg>${xmlEventoAssinado}</nfeDadosMsg>` +
    '</nfeRecepcaoEvento>' +
    '</soap12:Body>' +
    '</soap12:Envelope>'
  );
}

/**
 * Cliente do NFeRecepcaoEvento4 -- mTLS + XML já assinado (RSA-SHA1, ver
 * AssinadorXmlDsigEnvelopedService + EnviarManifestacaoUseCase) é passado pronto, este
 * client só transmite e parseia o retorno. cOrgao=91 fixo no próprio XML do evento (não
 * aqui). Decidir o que é sucesso/duplicidade/erro (cStat 135/136/573/outro) é
 * responsabilidade do caller, não deste client -- aqui só repassa o cStat bruto.
 */
@Injectable()
export class RecepcaoEventoSefazClient {
  constructor(private readonly config: ConfigService) {}

  async enviar(pfx: Buffer, passphrase: string, xmlEventoAssinado: string): Promise<ResultadoRecepcaoEvento> {
    const ambiente = (this.config.get<string>('SEFAZ_DISTRIBUICAO_AMBIENTE') as AmbienteSefazDfe | undefined) ?? 'homologacao';
    const { hostname, path } = BASE_RECEPCAO_EVENTO[ambiente];
    const corpoRequisicao = montarEnvelopeEvento(xmlEventoAssinado);

    const corpoResposta = await this.requisicaoHttpsComCertificado({ hostname, path, pfx, passphrase, corpoRequisicao });

    const retEnvEvento = extrairNoXmlOuEscapado(corpoResposta, 'retEnvEvento');
    const retEventoBruto = retEnvEvento.retEvento;
    const primeiroRetEvento = Array.isArray(retEventoBruto) ? retEventoBruto[0] : retEventoBruto;
    const infEvento = (primeiroRetEvento as Record<string, unknown> | undefined)?.infEvento as Record<string, unknown> | undefined;

    if (!infEvento) {
      throw new Error('Resposta do NFeRecepcaoEvento4 sem infEvento de retorno -- formato inesperado');
    }

    return {
      cStat: Number(infEvento.cStat),
      xMotivo: String(infEvento.xMotivo ?? ''),
      protocolo: infEvento.nProt ? String(infEvento.nProt) : null,
    };
  }

  private requisicaoHttpsComCertificado(opcoes: { hostname: string; path: string; pfx: Buffer; passphrase: string; corpoRequisicao: string }): Promise<string> {
    return new Promise((resolve, reject) => {
      const requisicao = https.request(
        {
          hostname: opcoes.hostname,
          path: opcoes.path,
          method: 'POST',
          pfx: opcoes.pfx,
          passphrase: opcoes.passphrase,
          headers: {
            // Mesmo motivo de distribuicao-dfe-sefaz.client.ts -- sem `action=` inventado.
            'Content-Type': 'application/soap+xml; charset=utf-8',
            'Content-Length': Buffer.byteLength(opcoes.corpoRequisicao),
          },
        },
        (resposta) => {
          let corpo = '';
          resposta.on('data', (pedaco) => (corpo += pedaco));
          resposta.on('end', () => {
            if (resposta.statusCode && resposta.statusCode >= 200 && resposta.statusCode < 300) {
              resolve(corpo);
            } else {
              reject(new Error(`NFeRecepcaoEvento4 falhou: HTTP ${resposta.statusCode} -- ${corpo}`));
            }
          });
        },
      );

      requisicao.on('error', reject);
      requisicao.write(opcoes.corpoRequisicao);
      requisicao.end();
    });
  }
}
