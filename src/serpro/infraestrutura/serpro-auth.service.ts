import * as https from 'node:https';
import { Inject, Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CERTIFICADOS_REPOSITORIO, CertificadosRepositorioPort } from '../../certificados/aplicacao/portas/certificados-repositorio.port';
import { CofreCertificadosService } from '../../common/cofre/cofre-certificados.service';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../empresas/aplicacao/portas/empresas-repositorio.port';
import { ModoAcessoSerpro } from '../../empresas/dominio/empresa';
import { AmbienteSerpro } from '../dominio/serpro';

interface TokenSerpro {
  accessToken: string;
  jwtToken: string | null; // null no trial -- não é exigido lá
  expiraEm: number; // epoch ms
}

// Token público de demonstração do próprio SERPRO (documentado nos cenários trial,
// ex: cenarios_trial/cenarios_ccmei/) -- não é segredo nosso, mas fica configurável via
// env caso o SERPRO troque.
const TOKEN_TRIAL_PADRAO = '06aef429-a981-3ec5-a1f8-71d38d86481e';

/** Chave fixa do cache de produção pra Modo A (certificado único da plataforma) -- só existe 1, nunca por empresa. */
const CHAVE_CACHE_PLATAFORMA = 'plataforma';

/**
 * Gerencia autenticação com o SERPRO -- dois caminhos completamente diferentes
 * (docs/SEGURANCA.md §3):
 *
 * - Trial: token público fixo, sem certificado, sem jwt_token. Testado de verdade
 *   contra o gateway real do SERPRO.
 * - Produção: POST autenticacao.sapi.serpro.gov.br/authenticate com Basic auth (a "key"
 *   da conta SERPRO da Jota, SERPRO_CONSUMER_KEY/SECRET -- sempre a mesma, não varia
 *   por empresa) + Role-Type: TERCEIROS + certificado mTLS. O CERTIFICADO usado no
 *   handshake é que varia por `modoAcessoSerpro` da empresa (ver
 *   `resolverCredencialCertificado`) -- Modo A usa o certificado único da plataforma,
 *   Modo B usa o certificado daquela empresa específica, do cofre. Mecânica confirmada
 *   contra a doc oficial só pro Modo A (docs/SEGURANCA.md §1) -- Modo B reusa a MESMA
 *   forma de requisição (melhor aproximação disponível), nunca confirmada à parte.
 */
@Injectable()
export class SerproAuthService {
  private cacheTrial: TokenSerpro | null = null;
  // Produção tem 1 token por credencial de autenticação, não 1 só pra tudo -- Modo A
  // (chave fixa `plataforma`) e cada empresa em Modo B (`empresa:<id>`) autenticam como
  // identidades diferentes, não podem compartilhar token.
  private cachesProducao = new Map<string, TokenSerpro>();

  constructor(
    private readonly config: ConfigService,
    @Inject(CERTIFICADOS_REPOSITORIO) private readonly certificadosRepositorio: CertificadosRepositorioPort,
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    private readonly cofreCertificados: CofreCertificadosService,
  ) {}

  async obterToken(
    ambiente: AmbienteSerpro,
    empresaId?: string,
    modoAcessoSerpro?: ModoAcessoSerpro,
    forcarRenovacao = false,
  ): Promise<TokenSerpro> {
    if (ambiente === 'trial') {
      if (!forcarRenovacao && this.cacheTrial && this.cacheTrial.expiraEm > Date.now()) {
        return this.cacheTrial;
      }
      this.cacheTrial = this.tokenTrial();
      return this.cacheTrial;
    }

    const chave = this.chaveCacheProducao(modoAcessoSerpro, empresaId);
    const cache = this.cachesProducao.get(chave);
    if (!forcarRenovacao && cache && cache.expiraEm > Date.now()) {
      return cache;
    }

    const token = await this.autenticarProducao(modoAcessoSerpro, empresaId);
    this.cachesProducao.set(chave, token);
    return token;
  }

  /** Invalida o cache -- chamado pelo gateway ao receber 401 (sem endpoint de refresh, ver §3). Precisa dos mesmos parâmetros de `obterToken` pra invalidar a chave certa, nunca todo mundo. */
  invalidarCache(ambiente: AmbienteSerpro, empresaId?: string, modoAcessoSerpro?: ModoAcessoSerpro): void {
    if (ambiente === 'trial') {
      this.cacheTrial = null;
      return;
    }
    this.cachesProducao.delete(this.chaveCacheProducao(modoAcessoSerpro, empresaId));
  }

  private chaveCacheProducao(modoAcessoSerpro?: ModoAcessoSerpro, empresaId?: string): string {
    return modoAcessoSerpro === 'certificado_proprio' && empresaId ? `empresa:${empresaId}` : CHAVE_CACHE_PLATAFORMA;
  }

  private tokenTrial(): TokenSerpro {
    return {
      accessToken: this.config.get<string>('SERPRO_TRIAL_TOKEN') ?? TOKEN_TRIAL_PADRAO,
      jwtToken: null,
      expiraEm: Date.now() + 24 * 60 * 60 * 1000, // token público fixo, cache só por não bater na rede à toa
    };
  }

  private async autenticarProducao(modoAcessoSerpro?: ModoAcessoSerpro, empresaId?: string): Promise<TokenSerpro> {
    const consumerKey = this.config.get<string>('SERPRO_CONSUMER_KEY');
    const consumerSecret = this.config.get<string>('SERPRO_CONSUMER_SECRET');
    if (!consumerKey || !consumerSecret) {
      throw new InternalServerErrorException('Ambiente de produção do SERPRO não configurado (SERPRO_CONSUMER_KEY/SECRET)');
    }

    const { pfx, passphrase } = await this.resolverCredencialCertificado(modoAcessoSerpro, empresaId);
    const credenciais = Buffer.from(`${consumerKey}:${consumerSecret}`).toString('base64');

    const corpo = await this.requisicaoHttpsComCertificado({
      hostname: 'autenticacao.sapi.serpro.gov.br',
      path: '/authenticate',
      metodo: 'POST',
      pfx,
      passphrase,
      headers: {
        Authorization: `Basic ${credenciais}`,
        'Role-Type': 'TERCEIROS',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      corpoRequisicao: 'grant_type=client_credentials',
    });

    const resposta = JSON.parse(corpo) as {
      access_token?: string;
      jwt_token?: string;
      expires_in?: number;
    };

    if (!resposta.access_token || !resposta.jwt_token) {
      throw new InternalServerErrorException('Resposta de autenticação do SERPRO sem os tokens esperados');
    }

    return {
      accessToken: resposta.access_token,
      jwtToken: resposta.jwt_token,
      // Margem de segurança de 60s antes da expiração real informada (~33min).
      expiraEm: Date.now() + (resposta.expires_in ?? 1800) * 1000 - 60_000,
    };
  }

  /**
   * Escolhe QUAL certificado faz o handshake mTLS -- nunca o inverso (uma empresa em
   * Modo B jamais autentica com o certificado da plataforma, e vice-versa, ver
   * docs/TESTES.md). Modo B lê do cofre (mesmo padrão de `AdnTransmissorClient`/
   * `AssinadorXmlDsigEnvelopedService` -- `CofreCertificadosService.recuperar` já
   * devolve o `.pfx` bruto decifrado + senha em texto puro, pronto pra `https.request`).
   */
  private async resolverCredencialCertificado(
    modoAcessoSerpro?: ModoAcessoSerpro,
    empresaId?: string,
  ): Promise<{ pfx: Buffer; passphrase: string }> {
    if (modoAcessoSerpro === 'certificado_proprio') {
      if (!empresaId) {
        throw new InternalServerErrorException('Autenticação em certificado_proprio exige empresaId');
      }
      const refs = await this.certificadosRepositorio.buscarRefsAtivoPorEmpresa(empresaId);
      if (!refs) {
        throw new InternalServerErrorException(`Empresa ${empresaId} em Modo B sem certificado digital ativo no cofre`);
      }
      const { arquivo, senha } = await this.cofreCertificados.recuperar(refs.arquivoRef, refs.senhaRef);
      return { pfx: arquivo, passphrase: senha };
    }

    // Modo A (procuração) -- certificado único da Jota. Voltou a reusar o mesmo
    // certificado-do-admin que já funciona pra Modo B (cofre), em vez de um arquivo em
    // disco via SERPRO_CERTIFICADO_PATH/SENHA (ENOENT recorrente -- volume nunca ficou
    // persistente de verdade no VPS, confirmado em produção 2026-12-20).
    const empresaPlataforma = await this.empresasRepositorio.buscarEmpresaInternaDaPlataforma();
    if (!empresaPlataforma) {
      throw new InternalServerErrorException('Empresa interna da plataforma não encontrada -- certificado do admin não pode ser resolvido');
    }
    const refs = await this.certificadosRepositorio.buscarRefsAtivoPorEmpresa(empresaPlataforma.id);
    if (!refs) {
      throw new InternalServerErrorException('Empresa interna da plataforma sem certificado digital ativo no cofre');
    }
    const { arquivo, senha } = await this.cofreCertificados.recuperar(refs.arquivoRef, refs.senhaRef);
    return { pfx: arquivo, passphrase: senha };
  }

  /**
   * `fetch` nativo não expõe configuração de certificado cliente (mTLS) sem
   * dependência extra (undici Agent) -- usando `node:https` direto só pra esta
   * chamada, que é a única que precisa de handshake com certificado.
   */
  private requisicaoHttpsComCertificado(opcoes: {
    hostname: string;
    path: string;
    metodo: string;
    pfx: Buffer;
    passphrase: string;
    headers: Record<string, string>;
    corpoRequisicao: string;
  }): Promise<string> {
    return new Promise((resolve, reject) => {
      const requisicao = https.request(
        {
          hostname: opcoes.hostname,
          path: opcoes.path,
          method: opcoes.metodo,
          pfx: opcoes.pfx,
          passphrase: opcoes.passphrase,
          headers: {
            ...opcoes.headers,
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
              reject(new Error(`SERPRO authenticate falhou: HTTP ${resposta.statusCode} -- ${corpo}`));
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
