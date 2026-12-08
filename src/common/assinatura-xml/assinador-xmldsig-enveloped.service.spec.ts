import { BadRequestException } from '@nestjs/common';
import { DOMParser } from '@xmldom/xmldom';
import * as forge from 'node-forge';
import * as xpath from 'xpath';
import { SignedXml } from 'xml-crypto';
import { extrairChaveECertificadoPem } from '../certificados/extrair-chave-certificado-pem';
import { AssinadorXmlDsigEnvelopedService, RSA_SHA1, RSA_SHA256 } from './assinador-xmldsig-enveloped.service';

/** Certificado self-signed descartável, só pra exercitar o pipeline PKCS12->PEM->assinatura -- nunca usado fora de teste. */
function gerarPfxTeste(senha: string): Buffer {
  const keys = forge.pki.rsa.generateKeyPair(2048);
  const cert = forge.pki.createCertificate();
  cert.publicKey = keys.publicKey;
  cert.serialNumber = '01';
  cert.validity.notBefore = new Date();
  cert.validity.notAfter = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
  const attrs = [{ name: 'commonName', value: 'EMPRESA TESTE LTDA:00000000000000' }];
  cert.setSubject(attrs);
  cert.setIssuer(attrs);
  cert.sign(keys.privateKey, forge.md.sha256.create());

  const p12Asn1 = forge.pkcs12.toPkcs12Asn1(keys.privateKey, cert, senha, { algorithm: '3des' });
  return Buffer.from(forge.asn1.toDer(p12Asn1).getBytes(), 'binary');
}

function lerAlgoritmoAssinatura(xmlAssinado: string): string | null {
  const doc = new DOMParser().parseFromString(xmlAssinado, 'text/xml');
  const no = xpath.select1("//*[local-name(.)='SignatureMethod']/@Algorithm", doc as never) as unknown as { value: string } | undefined;
  return no ? no.value : null;
}

function verificarAssinatura(xmlAssinado: string, certPem: string): boolean {
  const doc = new DOMParser().parseFromString(xmlAssinado, 'text/xml');
  const signatureNode = xpath.select1(
    "//*[local-name(.)='Signature' and namespace-uri(.)='http://www.w3.org/2000/09/xmldsig#']",
    doc as never,
  );
  if (!signatureNode) return false;
  const verificador = new SignedXml({ publicCert: certPem });
  verificador.loadSignature(signatureNode as never);
  return verificador.checkSignature(xmlAssinado);
}

describe('AssinadorXmlDsigEnvelopedService', () => {
  const empresaId = 'empresa-teste-1';
  const idElemento = 'evt-01';
  const xmlEntrada = `<infEvento xmlns="urn:teste" Id="${idElemento}"><tpEvento>210210</tpEvento></infEvento>`;

  let pfxBuffer: Buffer;
  let certPem: string;

  beforeAll(() => {
    pfxBuffer = gerarPfxTeste('senha-teste');
    certPem = extrairChaveECertificadoPem(pfxBuffer, 'senha-teste').certPem;
  });

  function montarServico(refs: { id: string; arquivoRef: string; senhaRef: string } | null) {
    const certificadosRepositorio = { buscarRefsAtivoPorEmpresa: jest.fn().mockResolvedValue(refs) };
    const cofreCertificados = { recuperar: jest.fn().mockResolvedValue({ arquivo: pfxBuffer, senha: 'senha-teste' }) };
    const servico = new AssinadorXmlDsigEnvelopedService(certificadosRepositorio as never, cofreCertificados as never);
    return { servico, certificadosRepositorio, cofreCertificados };
  }

  it('assina com RSA-SHA256 (DPS/NFS-e) e produz assinatura válida com o algoritmo correto', async () => {
    const { servico } = montarServico({ id: 'c1', arquivoRef: 'ref-arquivo', senhaRef: 'ref-senha' });

    const xmlAssinado = await servico.assinar(empresaId, idElemento, xmlEntrada, RSA_SHA256);

    expect(lerAlgoritmoAssinatura(xmlAssinado)).toBe('http://www.w3.org/2001/04/xmldsig-more#rsa-sha256');
    expect(verificarAssinatura(xmlAssinado, certPem)).toBe(true);
  });

  it('assina com RSA-SHA1 (manifestação NF-e) e produz assinatura válida com o algoritmo correto', async () => {
    const { servico } = montarServico({ id: 'c1', arquivoRef: 'ref-arquivo', senhaRef: 'ref-senha' });

    const xmlAssinado = await servico.assinar(empresaId, idElemento, xmlEntrada, RSA_SHA1);

    expect(lerAlgoritmoAssinatura(xmlAssinado)).toBe('http://www.w3.org/2000/09/xmldsig#rsa-sha1');
    expect(verificarAssinatura(xmlAssinado, certPem)).toBe(true);
  });

  it('nunca usa o mesmo algoritmo pros dois casos (SHA-256 de DPS e SHA-1 de manifestação são sempre diferentes)', async () => {
    const { servico } = montarServico({ id: 'c1', arquivoRef: 'ref-arquivo', senhaRef: 'ref-senha' });

    const assinadoSha256 = await servico.assinar(empresaId, idElemento, xmlEntrada, RSA_SHA256);
    const assinadoSha1 = await servico.assinar(empresaId, idElemento, xmlEntrada, RSA_SHA1);

    expect(lerAlgoritmoAssinatura(assinadoSha256)).not.toBe(lerAlgoritmoAssinatura(assinadoSha1));
  });

  it('rejeita empresa sem certificado ativo (Modo B) antes de tentar assinar', async () => {
    const { servico, cofreCertificados } = montarServico(null);

    await expect(servico.assinar(empresaId, idElemento, xmlEntrada, RSA_SHA256)).rejects.toBeInstanceOf(BadRequestException);
    expect(cofreCertificados.recuperar).not.toHaveBeenCalled();
  });
});
