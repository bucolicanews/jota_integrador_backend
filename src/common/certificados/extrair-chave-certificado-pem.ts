import { InternalServerErrorException } from '@nestjs/common';
import * as forge from 'node-forge';

export interface ChaveECertificadoPem {
  privateKeyPem: string;
  certPem: string;
}

/**
 * Extrai a chave privada + certificado-folha de um .pfx/.p12 em PEM, prontos pro xml-crypto.
 * Mesma biblioteca (node-forge) e mesmo princípio de `extrairValidadeDoPfx`
 * (certificados/dominio/certificado.ts) -- abrir o PKCS12 de verdade com a senha, nunca
 * confiar em metadado solto. Extraído de assinador-xml-dps.service.ts pra ser reaproveitado
 * por qualquer signer XML-DSig (DPS/NFS-e e manifestação do destinatário NF-e).
 */
export function extrairChaveECertificadoPem(arquivo: Buffer, senha: string): ChaveECertificadoPem {
  let p12: forge.pkcs12.Pkcs12Pfx;
  try {
    const asn1 = forge.asn1.fromDer(forge.util.createBuffer(arquivo.toString('binary')));
    p12 = forge.pkcs12.pkcs12FromAsn1(asn1, senha);
  } catch {
    throw new InternalServerErrorException('Senha incorreta ou arquivo de certificado inválido/corrompido ao abrir certificado pra assinatura');
  }

  const keyBags = p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag })[forge.pki.oids.pkcs8ShroudedKeyBag];
  const chave = keyBags?.[0]?.key;
  const certBags = p12.getBags({ bagType: forge.pki.oids.certBag })[forge.pki.oids.certBag];
  const certificado = certBags?.[0]?.cert;
  if (!chave || !certificado) {
    throw new InternalServerErrorException('Certificado sem chave privada ou certificado-folha utilizável pra assinatura');
  }

  return {
    privateKeyPem: forge.pki.privateKeyToPem(chave),
    certPem: forge.pki.certificateToPem(certificado),
  };
}
