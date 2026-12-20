import { InternalServerErrorException } from '@nestjs/common';
import { SerproAuthService } from './serpro-auth.service';

/**
 * Cobre docs/TESTES.md: "testar que uma empresa em Modo B nunca acidentalmente tenta
 * usar o certificado da plataforma (ou vice-versa) -- o SerproAuthService deve escolher
 * o fluxo certo a partir de modo_acesso_serpro, com teste que cobre os dois ramos."
 *
 * Modo A voltou a reusar o cofre (certificado do admin, mesma empresa interna da
 * plataforma) em vez de arquivo em disco (SERPRO_CERTIFICADO_PATH deu ENOENT recorrente
 * em produção, 2026-12-20 -- volume nunca ficou persistente de verdade no VPS).
 *
 * Testa só `resolverCredencialCertificado` (via cast -- é privado, mas é a unidade pura
 * de decisão, sem rede/HTTPS envolvida) -- `autenticarProducao` chama o SERPRO de
 * verdade, nunca roda em teste automatizado (docs/TESTES.md, "Produção... nunca usada em
 * testes automatizados/CI").
 */
describe('SerproAuthService -- resolverCredencialCertificado', () => {
  const empresaId = 'empresa-teste-1';
  const empresaPlataformaId = 'empresa-plataforma-1';

  function montarServico(opts: {
    empresaPlataforma?: { id: string } | null;
    refsPorEmpresa?: Record<string, { id: string; arquivoRef: string; senhaRef: string } | null>;
  }) {
    const config = { get: jest.fn() };
    const certificadosRepositorio = {
      buscarRefsAtivoPorEmpresa: jest.fn((id: string) => Promise.resolve(opts.refsPorEmpresa?.[id] ?? null)),
    };
    const empresasRepositorio = {
      buscarEmpresaInternaDaPlataforma: jest.fn().mockResolvedValue(opts.empresaPlataforma ?? { id: empresaPlataformaId }),
    };
    const cofreCertificados = { recuperar: jest.fn().mockResolvedValue({ arquivo: Buffer.from('pfx-cofre'), senha: 'senha-cofre' }) };

    const servico = new SerproAuthService(config as never, certificadosRepositorio as never, empresasRepositorio as never, cofreCertificados as never);
    const resolver = (servico as unknown as {
      resolverCredencialCertificado: (modo?: string, id?: string) => Promise<{ pfx: Buffer; passphrase: string }>;
    }).resolverCredencialCertificado.bind(servico);

    return { resolver, certificadosRepositorio, empresasRepositorio, cofreCertificados, config };
  }

  it('Modo B (certificado_proprio): busca o certificado da EMPRESA no cofre, nunca a empresa interna da plataforma', async () => {
    const refs = { id: 'cert-1', arquivoRef: 'ref-arquivo', senhaRef: 'ref-senha' };
    const { resolver, certificadosRepositorio, empresasRepositorio, cofreCertificados } = montarServico({
      refsPorEmpresa: { [empresaId]: refs },
    });

    const credencial = await resolver('certificado_proprio', empresaId);

    expect(certificadosRepositorio.buscarRefsAtivoPorEmpresa).toHaveBeenCalledWith(empresaId);
    expect(cofreCertificados.recuperar).toHaveBeenCalledWith(refs.arquivoRef, refs.senhaRef);
    expect(credencial).toEqual({ pfx: Buffer.from('pfx-cofre'), passphrase: 'senha-cofre' });
    expect(empresasRepositorio.buscarEmpresaInternaDaPlataforma).not.toHaveBeenCalled();
  });

  it('Modo B sem certificado ativo no cofre: lança erro claro, nunca cai pro certificado da plataforma', async () => {
    const { resolver, cofreCertificados, empresasRepositorio } = montarServico({ refsPorEmpresa: {} });

    await expect(resolver('certificado_proprio', empresaId)).rejects.toThrow(InternalServerErrorException);
    expect(cofreCertificados.recuperar).not.toHaveBeenCalled();
    expect(empresasRepositorio.buscarEmpresaInternaDaPlataforma).not.toHaveBeenCalled();
  });

  it('Modo A (procuracao): resolve a empresa interna da plataforma e busca o certificado dela no cofre, nunca o da empresa-cliente', async () => {
    const refs = { id: 'cert-plataforma', arquivoRef: 'ref-arquivo-plataforma', senhaRef: 'ref-senha-plataforma' };
    const { resolver, certificadosRepositorio, empresasRepositorio, cofreCertificados } = montarServico({
      refsPorEmpresa: { [empresaPlataformaId]: refs },
    });

    const credencial = await resolver('procuracao', empresaId);

    expect(empresasRepositorio.buscarEmpresaInternaDaPlataforma).toHaveBeenCalled();
    expect(certificadosRepositorio.buscarRefsAtivoPorEmpresa).toHaveBeenCalledWith(empresaPlataformaId);
    expect(cofreCertificados.recuperar).toHaveBeenCalledWith(refs.arquivoRef, refs.senhaRef);
    expect(credencial).toEqual({ pfx: Buffer.from('pfx-cofre'), passphrase: 'senha-cofre' });
  });

  it('Modo A sem empresa interna da plataforma cadastrada: lança erro claro, nunca consulta o cofre', async () => {
    const { resolver, cofreCertificados } = montarServico({ empresaPlataforma: null });

    await expect(resolver('procuracao', empresaId)).rejects.toThrow(InternalServerErrorException);
    expect(cofreCertificados.recuperar).not.toHaveBeenCalled();
  });

  it('Modo A sem certificado ativo no cofre da plataforma: lança erro claro', async () => {
    const { resolver, cofreCertificados } = montarServico({ refsPorEmpresa: {} });

    await expect(resolver('procuracao', empresaId)).rejects.toThrow(InternalServerErrorException);
    expect(cofreCertificados.recuperar).not.toHaveBeenCalled();
  });

  it('sem modoAcessoSerpro/empresaId (chamador antigo): cai no mesmo caminho de Modo A (certificado da plataforma)', async () => {
    const refs = { id: 'cert-plataforma', arquivoRef: 'ref-arquivo-plataforma', senhaRef: 'ref-senha-plataforma' };
    const { resolver, certificadosRepositorio } = montarServico({ refsPorEmpresa: { [empresaPlataformaId]: refs } });

    const credencial = await resolver(undefined, undefined);

    expect(credencial.passphrase).toBe('senha-cofre');
    expect(certificadosRepositorio.buscarRefsAtivoPorEmpresa).toHaveBeenCalledWith(empresaPlataformaId);
  });
});
