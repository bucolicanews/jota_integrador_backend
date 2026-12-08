import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { SignedXml } from 'xml-crypto';
import { CofreCertificadosService } from '../cofre/cofre-certificados.service';
import { CERTIFICADOS_REPOSITORIO, CertificadosRepositorioPort } from '../../certificados/aplicacao/portas/certificados-repositorio.port';
import { extrairChaveECertificadoPem } from '../certificados/extrair-chave-certificado-pem';

export interface AlgoritmoAssinaturaXmlDsig {
  signatureAlgorithm: string;
  digestAlgorithm: string;
}

/** DPS/NFS-e -- algoritmo e local de inserção do <Signature> ainda não confirmados campo a
 * campo contra o manual oficial (ver histórico em assinador-xml-dps.service.ts). */
export const RSA_SHA256: AlgoritmoAssinaturaXmlDsig = {
  signatureAlgorithm: 'http://www.w3.org/2001/04/xmldsig-more#rsa-sha256',
  digestAlgorithm: 'http://www.w3.org/2001/04/xmlenc#sha256',
};

/** Manifestação do destinatário NF-e (NFeRecepcaoEvento4) -- padrão histórico da NF-e é
 * RSA-SHA1, DIFERENTE do SHA-256 usado em DPS/NFS-e. Não trocar um pelo outro. */
export const RSA_SHA1: AlgoritmoAssinaturaXmlDsig = {
  signatureAlgorithm: 'http://www.w3.org/2000/09/xmldsig#rsa-sha1',
  digestAlgorithm: 'http://www.w3.org/2000/09/xmldsig#sha1',
};

/**
 * Assinatura XML-DSig enveloped genérica (C14N, referência por elemento `Id`) -- base
 * comum extraída de assinador-xml-dps.service.ts. Único ponto que decide qual certificado
 * usar (sempre Modo B, certificado próprio da empresa no cofre -- nunca o da Jota) e monta
 * a assinatura; o algoritmo (RSA_SHA256 vs RSA_SHA1 acima) é decidido pelo caller conforme
 * a spec do serviço de destino, nunca hardcoded aqui.
 */
@Injectable()
export class AssinadorXmlDsigEnvelopedService {
  constructor(
    @Inject(CERTIFICADOS_REPOSITORIO) private readonly certificadosRepositorio: CertificadosRepositorioPort,
    private readonly cofreCertificados: CofreCertificadosService,
  ) {}

  async assinar(empresaId: string, idElemento: string, xml: string, algoritmo: AlgoritmoAssinaturaXmlDsig): Promise<string> {
    const refs = await this.certificadosRepositorio.buscarRefsAtivoPorEmpresa(empresaId);
    if (!refs) {
      throw new BadRequestException('Empresa sem certificado digital ativo (Modo B) -- não é possível assinar o XML');
    }

    const { arquivo, senha } = await this.cofreCertificados.recuperar(refs.arquivoRef, refs.senhaRef);
    const { privateKeyPem, certPem } = extrairChaveECertificadoPem(arquivo, senha);

    const assinador = new SignedXml({
      privateKey: privateKeyPem,
      publicCert: certPem,
      signatureAlgorithm: algoritmo.signatureAlgorithm,
      canonicalizationAlgorithm: 'http://www.w3.org/TR/2001/REC-xml-c14n-20010315',
    });

    assinador.addReference({
      xpath: `//*[@Id='${idElemento}']`,
      transforms: ['http://www.w3.org/2000/09/xmldsig#enveloped-signature', 'http://www.w3.org/TR/2001/REC-xml-c14n-20010315'],
      digestAlgorithm: algoritmo.digestAlgorithm,
    });

    assinador.computeSignature(xml, { location: { reference: `//*[@Id='${idElemento}']`, action: 'append' } });
    return assinador.getSignedXml();
  }
}
