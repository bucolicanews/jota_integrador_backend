import { BadRequestException, Inject, Injectable, InternalServerErrorException } from '@nestjs/common';
import * as forge from 'node-forge';
import { SignedXml } from 'xml-crypto';
import { CofreCertificadosService } from '../../common/cofre/cofre-certificados.service';
import { CERTIFICADOS_REPOSITORIO, CertificadosRepositorioPort } from '../../certificados/aplicacao/portas/certificados-repositorio.port';

interface ChaveECertificadoPem {
  privateKeyPem: string;
  certPem: string;
}

/**
 * Extrai a chave privada + certificado-folha de um .pfx/.p12 em PEM, prontos pro xml-crypto.
 * Mesma biblioteca (node-forge) e mesmo princípio de `extrairValidadeDoPfx`
 * (certificado.ts) -- abrir o PKCS12 de verdade com a senha, nunca confiar em metadado solto.
 */
function extrairChaveECertificadoPem(arquivo: Buffer, senha: string): ChaveECertificadoPem {
  let p12: forge.pkcs12.Pkcs12Pfx;
  try {
    const asn1 = forge.asn1.fromDer(forge.util.createBuffer(arquivo.toString('binary')));
    p12 = forge.pkcs12.pkcs12FromAsn1(asn1, senha);
  } catch {
    throw new InternalServerErrorException('Senha incorreta ou arquivo de certificado inválido/corrompido ao assinar DPS');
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

/**
 * Assinatura XML-DSig do DPS -- PRIMEIRO uso real do cofre pra assinar algo (até aqui só
 * mTLS de autenticação REST, nunca assinatura de XML, ver serpro-auth.service.ts). Algoritmo
 * de assinatura/digest (RSA-SHA256/SHA256, canonicalização C14N) e o local exato de inserção
 * do elemento <Signature> dentro de infDPS NÃO estão confirmados campo a campo contra o
 * manual oficial (gov.br/nfse/.../documentacao-atual) -- levantamento indica enveloped +
 * C14N, SHA-256 é o padrão assumido (mais novo que o SHA-1 histórico de NFe), mas nunca
 * transmitir contra produção real sem validar a assinatura resultante num ambiente de
 * homologação primeiro.
 */
@Injectable()
export class AssinadorXmlDpsService {
  constructor(
    @Inject(CERTIFICADOS_REPOSITORIO) private readonly certificadosRepositorio: CertificadosRepositorioPort,
    private readonly cofreCertificados: CofreCertificadosService,
  ) {}

  async assinar(empresaId: string, idDps: string, xml: string): Promise<string> {
    const refs = await this.certificadosRepositorio.buscarRefsAtivoPorEmpresa(empresaId);
    if (!refs) {
      throw new BadRequestException('Empresa sem certificado digital ativo (Modo B) -- não é possível assinar o DPS');
    }

    const { arquivo, senha } = await this.cofreCertificados.recuperar(refs.arquivoRef, refs.senhaRef);
    const { privateKeyPem, certPem } = extrairChaveECertificadoPem(arquivo, senha);

    const assinador = new SignedXml({
      privateKey: privateKeyPem,
      publicCert: certPem,
      signatureAlgorithm: 'http://www.w3.org/2001/04/xmldsig-more#rsa-sha256',
      canonicalizationAlgorithm: 'http://www.w3.org/TR/2001/REC-xml-c14n-20010315',
    });

    assinador.addReference({
      xpath: `//*[@Id='${idDps}']`,
      transforms: ['http://www.w3.org/2000/09/xmldsig#enveloped-signature', 'http://www.w3.org/TR/2001/REC-xml-c14n-20010315'],
      digestAlgorithm: 'http://www.w3.org/2001/04/xmlenc#sha256',
    });

    assinador.computeSignature(xml, { location: { reference: `//*[@Id='${idDps}']`, action: 'append' } });
    return assinador.getSignedXml();
  }
}
