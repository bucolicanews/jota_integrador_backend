import { SincronizarDistribuicaoDfeEmpresaUseCase } from './sincronizar-distribuicao-dfe-empresa.usecase';

const EMPRESA_ID = 'empresa-1';
const REFS = { id: 'cert-1', arquivoRef: 'ref-arquivo', senhaRef: 'ref-senha' };
const EMPRESA = { id: EMPRESA_ID, cnpj: '00000000000001' };
const ESTADO_INICIAL = { empresaId: EMPRESA_ID, ultNsu: '000000000000000', maxNsu: '000000000000000', ultimaConsultaEm: null, bloqueadoAte: null };

function montarMocks() {
  const certificadosRepositorio = { buscarRefsAtivoPorEmpresa: jest.fn().mockResolvedValue(REFS) };
  const empresasRepositorio = { buscarPorId: jest.fn().mockResolvedValue(EMPRESA) };
  const estadoRepositorio = {
    obter: jest.fn(),
    reservarParaSincronizacao: jest.fn().mockResolvedValue(ESTADO_INICIAL),
    registrarLoteProcessado: jest.fn().mockResolvedValue(undefined),
    definirBloqueio: jest.fn().mockResolvedValue(undefined),
  };
  const distribuicaoDfeClient = { consultarPorNsu: jest.fn() };
  const processarDocZip = { executar: jest.fn().mockResolvedValue({ notaImportada: false }) };

  const useCase = new SincronizarDistribuicaoDfeEmpresaUseCase(
    certificadosRepositorio as never,
    empresasRepositorio as never,
    estadoRepositorio as never,
    distribuicaoDfeClient as never,
    processarDocZip as never,
  );

  return { useCase, certificadosRepositorio, empresasRepositorio, estadoRepositorio, distribuicaoDfeClient, processarDocZip };
}

function minutosAteDataPassada(data: Date): number {
  return (data.getTime() - Date.now()) / 60000;
}

describe('SincronizarDistribuicaoDfeEmpresaUseCase', () => {
  it('pula sem chamar nada quando a empresa não tem certificado ativo', async () => {
    const { useCase, certificadosRepositorio, estadoRepositorio, distribuicaoDfeClient } = montarMocks();
    certificadosRepositorio.buscarRefsAtivoPorEmpresa.mockResolvedValue(null);

    await useCase.executar(EMPRESA_ID);

    expect(estadoRepositorio.reservarParaSincronizacao).not.toHaveBeenCalled();
    expect(distribuicaoDfeClient.consultarPorNsu).not.toHaveBeenCalled();
  });

  it('pula sem chamar o SOAP quando o lock já está em uso (reservarParaSincronizacao retorna null)', async () => {
    const { useCase, estadoRepositorio, distribuicaoDfeClient } = montarMocks();
    estadoRepositorio.reservarParaSincronizacao.mockResolvedValue(null);

    await useCase.executar(EMPRESA_ID);

    expect(distribuicaoDfeClient.consultarPorNsu).not.toHaveBeenCalled();
    expect(estadoRepositorio.definirBloqueio).not.toHaveBeenCalled();
  });

  it('cStat 138 com ultNsu < maxNsu repete a consulta imediatamente com o NSU atualizado', async () => {
    const { useCase, distribuicaoDfeClient, estadoRepositorio } = montarMocks();
    distribuicaoDfeClient.consultarPorNsu
      .mockResolvedValueOnce({ cStat: 138, xMotivo: 'ok', ultNsu: '000000000000005', maxNsu: '000000000000010', docZips: [] })
      .mockResolvedValueOnce({ cStat: 138, xMotivo: 'ok', ultNsu: '000000000000010', maxNsu: '000000000000010', docZips: [] });

    await useCase.executar(EMPRESA_ID);

    expect(distribuicaoDfeClient.consultarPorNsu).toHaveBeenCalledTimes(2);
    expect(distribuicaoDfeClient.consultarPorNsu).toHaveBeenNthCalledWith(1, EMPRESA_ID, EMPRESA.cnpj, '000000000000000');
    expect(distribuicaoDfeClient.consultarPorNsu).toHaveBeenNthCalledWith(2, EMPRESA_ID, EMPRESA.cnpj, '000000000000005');
    expect(estadoRepositorio.registrarLoteProcessado).toHaveBeenCalledTimes(2);
  });

  it('cStat 138 com ultNsu === maxNsu para e bloqueia por ~1h', async () => {
    const { useCase, distribuicaoDfeClient, estadoRepositorio } = montarMocks();
    distribuicaoDfeClient.consultarPorNsu.mockResolvedValue({ cStat: 138, xMotivo: 'ok', ultNsu: '5', maxNsu: '5', docZips: [] });

    await useCase.executar(EMPRESA_ID);

    expect(distribuicaoDfeClient.consultarPorNsu).toHaveBeenCalledTimes(1);
    expect(estadoRepositorio.definirBloqueio).toHaveBeenCalledTimes(1);
    const ate = estadoRepositorio.definirBloqueio.mock.calls[0][1] as Date;
    expect(minutosAteDataPassada(ate)).toBeGreaterThan(55);
  });

  it('cStat 137 para sem repetir e bloqueia por ~1h', async () => {
    const { useCase, distribuicaoDfeClient, estadoRepositorio } = montarMocks();
    distribuicaoDfeClient.consultarPorNsu.mockResolvedValue({ cStat: 137, xMotivo: 'Nenhum documento localizado', ultNsu: '0', maxNsu: '0', docZips: [] });

    await useCase.executar(EMPRESA_ID);

    expect(distribuicaoDfeClient.consultarPorNsu).toHaveBeenCalledTimes(1);
    const ate = estadoRepositorio.definirBloqueio.mock.calls[0][1] as Date;
    expect(minutosAteDataPassada(ate)).toBeGreaterThan(55);
  });

  it('cStat 656 para imediatamente e bloqueia por ~1h -- nunca repete na mesma execução', async () => {
    const { useCase, distribuicaoDfeClient, estadoRepositorio } = montarMocks();
    distribuicaoDfeClient.consultarPorNsu.mockResolvedValue({ cStat: 656, xMotivo: 'Consumo Indevido', ultNsu: '0', maxNsu: '0', docZips: [] });

    await useCase.executar(EMPRESA_ID);

    expect(distribuicaoDfeClient.consultarPorNsu).toHaveBeenCalledTimes(1);
    const ate = estadoRepositorio.definirBloqueio.mock.calls[0][1] as Date;
    expect(minutosAteDataPassada(ate)).toBeGreaterThan(55);
  });

  it('cStat inesperado para e bloqueia por ~1h (trata como potencialmente persistente)', async () => {
    const { useCase, distribuicaoDfeClient, estadoRepositorio } = montarMocks();
    distribuicaoDfeClient.consultarPorNsu.mockResolvedValue({ cStat: 999, xMotivo: 'desconhecido', ultNsu: '0', maxNsu: '0', docZips: [] });

    await useCase.executar(EMPRESA_ID);

    expect(distribuicaoDfeClient.consultarPorNsu).toHaveBeenCalledTimes(1);
    const ate = estadoRepositorio.definirBloqueio.mock.calls[0][1] as Date;
    expect(minutosAteDataPassada(ate)).toBeGreaterThan(55);
  });

  it('exceção de rede/parse bloqueia por ~15min (mais curto) e relança o erro', async () => {
    const { useCase, distribuicaoDfeClient, estadoRepositorio } = montarMocks();
    distribuicaoDfeClient.consultarPorNsu.mockRejectedValue(new Error('timeout'));

    await expect(useCase.executar(EMPRESA_ID)).rejects.toThrow('timeout');

    const ate = estadoRepositorio.definirBloqueio.mock.calls[0][1] as Date;
    const minutos = minutosAteDataPassada(ate);
    expect(minutos).toBeGreaterThan(10);
    expect(minutos).toBeLessThan(20);
  });

  it('erro ao processar 1 docZip não aborta o lote -- os outros continuam e o NSU avança', async () => {
    const { useCase, distribuicaoDfeClient, processarDocZip, estadoRepositorio } = montarMocks();
    distribuicaoDfeClient.consultarPorNsu.mockResolvedValue({
      cStat: 138,
      xMotivo: 'ok',
      ultNsu: '2',
      maxNsu: '2',
      docZips: [
        { nsu: '1', schema: 'resNFe_v1.01.xsd', conteudoBase64: 'a' },
        { nsu: '2', schema: 'procNFe_v4.00.xsd', conteudoBase64: 'b' },
      ],
    });
    processarDocZip.executar.mockRejectedValueOnce(new Error('doc 1 corrompido')).mockResolvedValueOnce({ notaImportada: true });

    const resultado = await useCase.executar(EMPRESA_ID);

    expect(processarDocZip.executar).toHaveBeenCalledTimes(2);
    expect(estadoRepositorio.registrarLoteProcessado).toHaveBeenCalledWith(EMPRESA_ID, '2', '2');
    // O doc que falhou não conta, só o segundo (que importou de verdade).
    expect(resultado).toEqual({ notasImportadas: 1 });
  });

  it('soma notasImportadas de todos os lotes da execução (loop imediato incluso), nunca conta resNFe/evento', async () => {
    const { useCase, distribuicaoDfeClient, processarDocZip } = montarMocks();
    distribuicaoDfeClient.consultarPorNsu
      .mockResolvedValueOnce({
        cStat: 138,
        xMotivo: 'ok',
        ultNsu: '1',
        maxNsu: '2',
        docZips: [{ nsu: '1', schema: 'procNFe_v4.00.xsd', conteudoBase64: 'a' }],
      })
      .mockResolvedValueOnce({
        cStat: 138,
        xMotivo: 'ok',
        ultNsu: '2',
        maxNsu: '2',
        docZips: [
          { nsu: '2', schema: 'procNFe_v4.00.xsd', conteudoBase64: 'b' },
          { nsu: '2b', schema: 'resNFe_v1.01.xsd', conteudoBase64: 'c' },
        ],
      });
    processarDocZip.executar
      .mockResolvedValueOnce({ notaImportada: true })
      .mockResolvedValueOnce({ notaImportada: true })
      .mockResolvedValueOnce({ notaImportada: false });

    const resultado = await useCase.executar(EMPRESA_ID);

    expect(resultado).toEqual({ notasImportadas: 2 });
  });

  it('para no teto de 20 iterações sem erro, preservando o último ultNsu salvo', async () => {
    const { useCase, distribuicaoDfeClient, estadoRepositorio } = montarMocks();
    // ultNsu nunca alcança maxNsu -- forçaria loop infinito sem o teto.
    distribuicaoDfeClient.consultarPorNsu.mockImplementation((_empresaId: string, _cnpj: string, ultNsuAtual: string) => {
      const proximo = String(Number(ultNsuAtual) + 1);
      return Promise.resolve({ cStat: 138, xMotivo: 'ok', ultNsu: proximo, maxNsu: '999', docZips: [] });
    });

    await expect(useCase.executar(EMPRESA_ID)).resolves.not.toThrow();

    expect(distribuicaoDfeClient.consultarPorNsu).toHaveBeenCalledTimes(20);
    expect(estadoRepositorio.definirBloqueio).toHaveBeenCalledTimes(1);
  });
});
