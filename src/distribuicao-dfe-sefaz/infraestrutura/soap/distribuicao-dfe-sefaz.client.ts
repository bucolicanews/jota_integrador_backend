import * as https from 'node:https';
import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CofreCertificadosService } from '../../../common/cofre/cofre-certificados.service';
import { CERTIFICADOS_REPOSITORIO, CertificadosRepositorioPort } from '../../../certificados/aplicacao/portas/certificados-repositorio.port';
import { padNsu } from '../../dominio/estado-distribuicao-dfe';
import { extrairNoXmlOuEscapado } from './soap-resposta.util';

type AmbienteSefazDfe = 'homologacao' | 'producao';

/**
 * Hostnames/paths conforme doc oficial colado pelo usuário (NT 2014.002 + Relação de
 * Serviços Web). NÃO confirmado contra WSDL ao vivo nesta implementação -- validar na
 * Fase de verificação manual em homologação antes de qualquer uso real (ver plano).
 * Default é SEMPRE homologacao -- produção só via SEFAZ_DISTRIBUICAO_AMBIENTE=producao
 * explícito, nunca default (regra de segurança do projeto: nunca testar prod sem
 * autorização explícita).
 */
const BASE_DISTRIBUICAO: Record<AmbienteSefazDfe, { hostname: string; path: string }> = {
  producao: { hostname: 'www1.nfe.fazenda.gov.br', path: '/NFeDistribuicaoDFe/NFeDistribuicaoDFe.asmx' },
  // "hom1", NUNCA "hom" -- hom.nfe.fazenda.gov.br foi desligado em 2022-05-23 (ver
  // confiar-ca-adicional-sefaz.ts), causou 404 real em 2026-12-08 até ser achado.
  homologacao: { hostname: 'hom1.nfe.fazenda.gov.br', path: '/NFeDistribuicaoDFe/NFeDistribuicaoDFe.asmx' },
};

export interface DocZipRecebido {
  nsu: string;
  schema: string;
  conteudoBase64: string;
}

export interface ResultadoConsultaDistribuicaoDfe {
  cStat: number;
  xMotivo: string;
  ultNsu: string;
  maxNsu: string;
  docZips: DocZipRecebido[];
}

function paraArray<T>(valor: T | T[] | undefined | null): T[] {
  if (valor === undefined || valor === null) return [];
  return Array.isArray(valor) ? valor : [valor];
}

function mapearDocZip(item: unknown): DocZipRecebido {
  const registro = item as Record<string, unknown>;
  return {
    nsu: String(registro['@_NSU'] ?? ''),
    schema: String(registro['@_schema'] ?? ''),
    conteudoBase64: String(registro['#text'] ?? ''),
  };
}

function montarEnvelopeConsulta(tpAmb: '1' | '2', cUFAutor: string | undefined, cnpj: string, ultNsuPadded: string): string {
  // cUFAutor tem occurrence 0-1 no schema (confirmado via MOC/NT) -- fica ausente quando
  // a empresa não tem UF cadastrada, o projeto hoje não rastreia UF de estabelecimento.
  const cUFAutorTag = cUFAutor ? `<cUFAutor>${cUFAutor}</cUFAutor>` : '';
  return (
    '<?xml version="1.0" encoding="utf-8"?>' +
    '<soap12:Envelope xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns:soap12="http://www.w3.org/2003/05/soap-envelope">' +
    '<soap12:Body>' +
    '<nfeDistDFeInteresse xmlns="http://www.portalfiscal.inf.br/nfe/wsdl/NFeDistribuicaoDFe">' +
    '<nfeDadosMsg>' +
    '<distDFeInt xmlns="http://www.portalfiscal.inf.br/nfe" versao="1.01">' +
    `<tpAmb>${tpAmb}</tpAmb>` +
    cUFAutorTag +
    `<CNPJ>${cnpj}</CNPJ>` +
    `<distNSU><ultNSU>${ultNsuPadded}</ultNSU></distNSU>` +
    '</distDFeInt>' +
    '</nfeDadosMsg>' +
    '</nfeDistDFeInteresse>' +
    '</soap12:Body>' +
    '</soap12:Envelope>'
  );
}

/**
 * Cliente do NFeDistribuicaoDFe -- só mTLS, SEM assinatura XML (confirmado na doc: "O XML
 * da consulta não precisa de assinatura XMLDSig"). Certificado é SEMPRE da empresa (Modo
 * B, cofre) -- a SEFAZ autentica pelo CNPJ raiz do certificado, nunca o da Jota (ver
 * contexto de distribuicao-dfe-sefaz.module.ts). Mesma mecânica `node:https` +
 * `pfx`/`passphrase` de adn-transmissor.client.ts/serpro-auth.service.ts, SOAP 1.2 à mão
 * (sem lib `soap`/WSDL) -- resposta parseada com fast-xml-parser.
 */
@Injectable()
export class DistribuicaoDfeSefazClient {
  constructor(
    @Inject(CERTIFICADOS_REPOSITORIO) private readonly certificadosRepositorio: CertificadosRepositorioPort,
    private readonly cofreCertificados: CofreCertificadosService,
    private readonly config: ConfigService,
  ) {}

  async consultarPorNsu(empresaId: string, cnpj: string, ultNsu: string, cUFAutor?: string): Promise<ResultadoConsultaDistribuicaoDfe> {
    const refs = await this.certificadosRepositorio.buscarRefsAtivoPorEmpresa(empresaId);
    if (!refs) {
      throw new BadRequestException('Empresa sem certificado digital ativo (Modo B) -- não é possível consultar o NFeDistribuicaoDFe');
    }
    const { arquivo, senha } = await this.cofreCertificados.recuperar(refs.arquivoRef, refs.senhaRef);

    const ambiente = (this.config.get<string>('SEFAZ_DISTRIBUICAO_AMBIENTE') as AmbienteSefazDfe | undefined) ?? 'homologacao';
    const tpAmb: '1' | '2' = ambiente === 'producao' ? '1' : '2';
    const { hostname, path } = BASE_DISTRIBUICAO[ambiente];
    const corpoRequisicao = montarEnvelopeConsulta(tpAmb, cUFAutor, cnpj, padNsu(ultNsu));

    const corpoResposta = await this.requisicaoHttpsComCertificado({ hostname, path, pfx: arquivo, passphrase: senha, corpoRequisicao });

    const retDistDFeInt = extrairNoXmlOuEscapado(corpoResposta, 'retDistDFeInt');
    const cStat = Number(retDistDFeInt.cStat);
    const xMotivo = String(retDistDFeInt.xMotivo ?? '');
    const ultNsuResposta = String(retDistDFeInt.ultNSU ?? ultNsu);
    const maxNsuResposta = String(retDistDFeInt.maxNSU ?? ultNsuResposta);
    const loteBruto = (retDistDFeInt.loteDistDFeInt as Record<string, unknown> | undefined)?.docZip;

    return {
      cStat,
      xMotivo,
      ultNsu: ultNsuResposta,
      maxNsu: maxNsuResposta,
      docZips: paraArray(loteBruto).map(mapearDocZip),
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
            // Header exatamente como no doc colado pelo usuário (SOAP 1.2, sem SOAPAction
            // nem parâmetro `action` no Content-Type) -- 404 real recebido da SEFAZ em
            // 2026-12-08 com `action=` incluído (valor inventado, nunca confirmado contra
            // doc oficial), removido de propósito pra não divergir do que está documentado.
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
              reject(new Error(`NFeDistribuicaoDFe falhou: HTTP ${resposta.statusCode} -- ${corpo}`));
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
