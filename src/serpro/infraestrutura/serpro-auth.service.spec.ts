import { InternalServerErrorException } from '@nestjs/common';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SerproAuthService } from './serpro-auth.service';

/**
 * Cobre docs/TESTES.md: "testar que uma empresa em Modo B nunca acidentalmente tenta
 * usar o certificado da plataforma (ou vice-versa) -- o SerproAuthService deve escolher
 * o fluxo certo a partir de modo_acesso_serpro, com teste que cobre os dois ramos."
 *
 * Testa só `resolverCredencialCertificado` (via cast -- é privado, mas é a unidade pura
 * de decisão, sem rede/HTTPS envolvida) -- `autenticarProducao` chama o SERPRO de
 * verdade, nunca roda em teste automatizado (docs/TESTES.md, "Produção... nunca usada em
 * testes automatizados/CI").
 */
describe('SerproAuthService -- resolverCredencialCertificado', () => {
  const empresaId = 'empresa-teste-1';

  function montarServico(opts: {
    certificadoPath?: string;
    certificadoSenha?: string;
    refs?: { id: string; arquivoRef: string; senhaRef: string } | null;
  }) {
    const valores: Record<string, string | undefined> = {
      SERPRO_CERTIFICADO_PATH: opts.certificadoPath,
      SERPRO_CERTIFICADO_SENHA: opts.certificadoSenha,
    };
    const config = { get: jest.fn((chave: string) => valores[chave]) };
    const certificadosRepositorio = { buscarRefsAtivoPorEmpresa: jest.fn().mockResolvedValue(opts.refs ?? null) };
    const cofreCertificados = { recuperar: jest.fn().mockResolvedValue({ arquivo: Buffer.from('pfx-empresa'), senha: 'senha-empresa' }) };

    const servico = new SerproAuthService(config as never, certificadosRepositorio as never, cofreCertificados as never);
    const resolver = (servico as unknown as {
      resolverCredencialCertificado: (modo?: string, id?: string) => Promise<{ pfx: Buffer; passphrase: string }>;
    }).resolverCredencialCertificado.bind(servico);

    return { resolver, certificadosRepositorio, cofreCertificados, config };
  }

  it('Modo B (certificado_proprio): busca o certificado da EMPRESA no cofre, nunca lê o certificado da plataforma', async () => {
    const refs = { id: 'cert-1', arquivoRef: 'ref-arquivo', senhaRef: 'ref-senha' };
    const { resolver, certificadosRepositorio, cofreCertificados, config } = montarServico({ refs });

    const credencial = await resolver('certificado_proprio', empresaId);

    expect(certificadosRepositorio.buscarRefsAtivoPorEmpresa).toHaveBeenCalledWith(empresaId);
    expect(cofreCertificados.recuperar).toHaveBeenCalledWith(refs.arquivoRef, refs.senhaRef);
    expect(credencial).toEqual({ pfx: Buffer.from('pfx-empresa'), passphrase: 'senha-empresa' });
    expect(config.get).not.toHaveBeenCalledWith('SERPRO_CERTIFICADO_PATH');
  });

  it('Modo B sem certificado ativo no cofre: lança erro claro, nunca cai pro certificado da plataforma', async () => {
    const { resolver, cofreCertificados } = montarServico({ refs: null });

    await expect(resolver('certificado_proprio', empresaId)).rejects.toThrow(InternalServerErrorException);
    expect(cofreCertificados.recuperar).not.toHaveBeenCalled();
  });

  it('Modo A (procuracao): usa o certificado único da plataforma, nunca consulta o cofre da empresa', async () => {
    const pasta = mkdtempSync(join(tmpdir(), 'serpro-cert-'));
    const certificadoPath = join(pasta, 'plataforma.pfx');
    writeFileSync(certificadoPath, 'pfx-plataforma');

    const { resolver, certificadosRepositorio, cofreCertificados } = montarServico({
      certificadoPath,
      certificadoSenha: 'senha-plataforma',
    });

    const credencial = await resolver('procuracao', empresaId);

    expect(credencial).toEqual({ pfx: Buffer.from('pfx-plataforma'), passphrase: 'senha-plataforma' });
    expect(certificadosRepositorio.buscarRefsAtivoPorEmpresa).not.toHaveBeenCalled();
    expect(cofreCertificados.recuperar).not.toHaveBeenCalled();
  });

  it('sem modoAcessoSerpro/empresaId (chamador antigo): cai no certificado da plataforma, nunca no cofre', async () => {
    const pasta = mkdtempSync(join(tmpdir(), 'serpro-cert-'));
    const certificadoPath = join(pasta, 'plataforma.pfx');
    writeFileSync(certificadoPath, 'pfx-plataforma');

    const { resolver, certificadosRepositorio } = montarServico({ certificadoPath, certificadoSenha: 'senha-plataforma' });

    const credencial = await resolver(undefined, undefined);

    expect(credencial.passphrase).toBe('senha-plataforma');
    expect(certificadosRepositorio.buscarRefsAtivoPorEmpresa).not.toHaveBeenCalled();
  });
});
