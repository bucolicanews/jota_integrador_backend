import * as https from 'node:https';
import { gunzipSync, gzipSync } from 'node:zlib';
import { BadRequestException, Inject, Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CofreCertificadosService } from '../../common/cofre/cofre-certificados.service';
import { CERTIFICADOS_REPOSITORIO, CertificadosRepositorioPort } from '../../certificados/aplicacao/portas/certificados-repositorio.port';
import { ResultadoTransmissaoDps } from '../dominio/resultado-transmissao-dps';

type AmbienteAdn = 'homologacao' | 'producao_restrita' | 'producao';

/**
 * PENDÊNCIA BLOQUEANTE (ver plano, Fase 6): hostname/path abaixo vêm de levantamento contra
 * fontes de integradores (não é leitura byte a byte do manual oficial em
 * gov.br/nfse/.../documentacao-atual, que até 2026-11-21 só documenta CONSULTA via ADN pro
 * contribuinte, não a transmissão) -- confirmado de forma convergente em 2 fontes
 * independentes (resumo de integração + issue pública de implementação): POST
 * `https://sefin.nfse.gov.br/SefinNacional/nfse` com `{"dpsXmlGZipB64": "<assinado+gzip+
 * base64>"}`, resposta síncrona com `nfseXmlGZipB64` (sucesso) ou `{"erros":[...]}` (falha).
 * `homologacao`/`homolog.sefin.nfse.gov.br` NÃO EXISTE -- CONFIRMADO 2026-11-21 (DNS real:
 * `getaddrinfo ENOTFOUND homolog.sefin.nfse.gov.br`, chamada real com certificado válido).
 * Ambiente de teste real é "produção restrita" (`producao_restrita`,
 * `sefin.producaorestrita.nfse.gov.br`, resolve e é citado no manual oficial como "destinada
 * a testes por municípios conveniados") -- usar sempre esse pra qualquer teste, nunca
 * `homologacao` (mantido no type só pra não quebrar quem já setou essa string, mas é
 * essencialmente morto). NUNCA habilitar `producao` sem antes validar DPS real contra
 * `producao_restrita` e comparar byte a byte com o Swagger oficial
 * (`adn.producaorestrita.nfse.gov.br/contribuintes/docs`, mencionado nas fontes mas não
 * acessado ainda).
 *
 * PENDÊNCIA BLOQUEANTE REAL (testado 2026-11-21 contra `producao_restrita` com certificado
 * ICP-Brasil A1 válido, CNPJ real): TCP conecta normal (`Test-NetConnection` confirma
 * `TcpTestSucceeded: True` na porta 443), mas o handshake TLS/mTLS do Node trava
 * (`connect ETIMEDOUT`) -- parece drop silencioso do servidor pra certificado não
 * credenciado, não bug deste client. Achado: existe processo de CREDENCIAMENTO PRÉVIO
 * obrigatório via sistema "SEFIN Solicitações" (tipo de solicitação "ACESSO AO EMISSOR
 * NACIONAL" -- produção restrita e produção são credenciamentos separados), feito com
 * login gov.br (Prata/Ouro) ou o próprio certificado e-CNPJ em
 * `nfse.gov.br/EmissorNacional/Login`. Sem isso, nenhuma chamada deste client funciona,
 * mesmo com DPS/assinatura/payload 100% corretos -- não é algo que mais código resolve.
 */
const BASE_POR_AMBIENTE: Record<AmbienteAdn, { hostname: string; path: string }> = {
  homologacao: { hostname: 'homolog.sefin.nfse.gov.br', path: '/nfse' },
  producao_restrita: { hostname: 'sefin.producaorestrita.nfse.gov.br', path: '/SefinNacional/nfse' },
  producao: { hostname: 'sefin.nfse.gov.br', path: '/SefinNacional/nfse' },
};

/**
 * PENDÊNCIA BLOQUEANTE (Fase 8): evento de cancelamento (e101101) levantado em fórum de
 * integradores (forum.nfsebrasil.com.br), NÃO confirmado contra o manual oficial nem
 * testado em homologação -- nome exato do campo JSON do envelope é um CHUTE por analogia
 * com `dpsXmlGZipB64` (`pedidoRegistroEventoXmlGZipB64`), catálogo de `cMotivo` incompleto
 * (só "1 = Erro na Emissão" confirmado) e prazo de cancelamento sem fonte. Path
 * `/{chaveAcesso}/eventos` tem o mesmo padrão `/SefinNacional` em produção que `/nfse`, mas
 * o path de homologação pro endpoint de eventos nunca foi visto numa fonte, só inferido por
 * simetria com o de DPS -- validar os dois antes de qualquer cancelamento real.
 */
function pathEventos(ambiente: AmbienteAdn, chaveAcesso: string): string {
  return `${BASE_POR_AMBIENTE[ambiente].path}/${chaveAcesso}/eventos`;
}

interface RespostaSefinNacional {
  nfseXmlGZipB64?: string;
  erros?: { codigo: string; descricao: string; complemento?: string }[];
}

interface RespostaEventoSefinNacional {
  erro?: { codigo: string; descricao: string; complemento?: string }[];
}

/**
 * Transmite o DPS já assinado (Fase 5) pra Sefin Nacional/ADN. Autenticação é mTLS com o
 * MESMO certificado A1 que assinou o XML (sem OAuth/token, "quem tem o .pfx emite") --
 * mesma mecânica de `node:https` com `pfx`/`passphrase` já usada em `serpro-auth.service.ts`,
 * mas aqui o certificado é da EMPRESA (cofre, Modo B), nunca o da Jota.
 */
@Injectable()
export class AdnTransmissorClient {
  constructor(
    @Inject(CERTIFICADOS_REPOSITORIO) private readonly certificadosRepositorio: CertificadosRepositorioPort,
    private readonly cofreCertificados: CofreCertificadosService,
    private readonly config: ConfigService,
  ) {}

  async transmitir(empresaId: string, xmlAssinado: string): Promise<ResultadoTransmissaoDps> {
    const refs = await this.certificadosRepositorio.buscarRefsAtivoPorEmpresa(empresaId);
    if (!refs) {
      throw new BadRequestException('Empresa sem certificado digital ativo (Modo B) -- não é possível transmitir ao ADN');
    }
    const { arquivo, senha } = await this.cofreCertificados.recuperar(refs.arquivoRef, refs.senhaRef);

    const dpsXmlGZipB64 = gzipSync(Buffer.from(xmlAssinado, 'utf8')).toString('base64');
    const ambiente = (this.config.get<string>('ADN_AMBIENTE') as AmbienteAdn | undefined) ?? 'producao_restrita';
    const { hostname, path } = BASE_POR_AMBIENTE[ambiente];
    const corpoRequisicao = JSON.stringify({ dpsXmlGZipB64 });

    const corpoResposta = await this.requisicaoHttpsComCertificado({
      hostname,
      path,
      pfx: arquivo,
      passphrase: senha,
      corpoRequisicao,
    });

    const resposta = JSON.parse(corpoResposta) as RespostaSefinNacional;

    if (resposta.erros && resposta.erros.length > 0) {
      return { sucesso: false, erros: resposta.erros };
    }
    if (!resposta.nfseXmlGZipB64) {
      throw new InternalServerErrorException('Resposta da Sefin Nacional sem nfseXmlGZipB64 nem erros -- formato inesperado');
    }

    const nfseXml = gunzipSync(Buffer.from(resposta.nfseXmlGZipB64, 'base64')).toString('utf8');
    return { sucesso: true, nfseXml };
  }

  /** Transmite evento (cancelamento, e101101) já assinado -- ver pendência em `pathEventos`. */
  async transmitirEvento(empresaId: string, chaveAcesso: string, xmlEventoAssinado: string): Promise<ResultadoTransmissaoDps> {
    const refs = await this.certificadosRepositorio.buscarRefsAtivoPorEmpresa(empresaId);
    if (!refs) {
      throw new BadRequestException('Empresa sem certificado digital ativo (Modo B) -- não é possível transmitir evento ao ADN');
    }
    const { arquivo, senha } = await this.cofreCertificados.recuperar(refs.arquivoRef, refs.senhaRef);

    const ambiente = (this.config.get<string>('ADN_AMBIENTE') as AmbienteAdn | undefined) ?? 'producao_restrita';
    const pedidoRegistroEventoXmlGZipB64 = gzipSync(Buffer.from(xmlEventoAssinado, 'utf8')).toString('base64');
    const corpoRequisicao = JSON.stringify({ pedidoRegistroEventoXmlGZipB64 });

    const corpoResposta = await this.requisicaoHttpsComCertificado({
      hostname: BASE_POR_AMBIENTE[ambiente].hostname,
      path: pathEventos(ambiente, chaveAcesso),
      pfx: arquivo,
      passphrase: senha,
      corpoRequisicao,
    });

    const resposta = JSON.parse(corpoResposta) as RespostaEventoSefinNacional;
    if (resposta.erro && resposta.erro.length > 0) {
      return { sucesso: false, erros: resposta.erro };
    }
    return { sucesso: true };
  }

  private requisicaoHttpsComCertificado(opcoes: {
    hostname: string;
    path: string;
    pfx: Buffer;
    passphrase: string;
    corpoRequisicao: string;
  }): Promise<string> {
    return new Promise((resolve, reject) => {
      const requisicao = https.request(
        {
          hostname: opcoes.hostname,
          path: opcoes.path,
          method: 'POST',
          pfx: opcoes.pfx,
          passphrase: opcoes.passphrase,
          headers: {
            'Content-Type': 'application/json',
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
              reject(new Error(`Transmissão ao ADN falhou: HTTP ${resposta.statusCode} -- ${corpo}`));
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
