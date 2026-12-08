import { gzipSync } from 'zlib';
import { ProcessarDocZipUseCase } from './processar-doc-zip.usecase';

const EMPRESA_ID = 'empresa-1';
const CHAVE = '35261200000000000000550010000001231000001230';

function base64(xml: string): string {
  return gzipSync(Buffer.from(xml, 'utf8')).toString('base64');
}

function montarMocks() {
  const ingerirNotaFiscal = { executar: jest.fn().mockResolvedValue({ notaId: 'nota-1', duplicada: false }) };
  const notasFiscaisRepositorio = { buscarPorChave: jest.fn().mockResolvedValue(null) };
  const enviarManifestacao = { executar: jest.fn().mockResolvedValue(undefined) };
  const registrarEventoRecebido = { executar: jest.fn().mockResolvedValue(undefined) };

  const useCase = new ProcessarDocZipUseCase(
    ingerirNotaFiscal as never,
    notasFiscaisRepositorio as never,
    enviarManifestacao as never,
    registrarEventoRecebido as never,
  );

  return { useCase, ingerirNotaFiscal, notasFiscaisRepositorio, enviarManifestacao, registrarEventoRecebido };
}

describe('ProcessarDocZipUseCase', () => {
  it('roteia procNFe pro IngerirNotaFiscalUseCase sem alteração, com o XML descomprimido, e conta como importada quando não é duplicada', async () => {
    const { useCase, ingerirNotaFiscal } = montarMocks();
    const xml = '<nfeProc><NFe/><protNFe/></nfeProc>';

    const resultado = await useCase.executar(EMPRESA_ID, { nsu: '1', schema: 'procNFe_v4.00.xsd', conteudoBase64: base64(xml) });

    expect(ingerirNotaFiscal.executar).toHaveBeenCalledWith(EMPRESA_ID, xml);
    expect(resultado).toEqual({ notaImportada: true });
  });

  it('procNFe duplicado (já capturado pelo agente local) não conta como importado', async () => {
    const { useCase, ingerirNotaFiscal } = montarMocks();
    ingerirNotaFiscal.executar.mockResolvedValue({ notaId: 'nota-1', duplicada: true });

    const resultado = await useCase.executar(EMPRESA_ID, { nsu: '1', schema: 'procNFe_v4.00.xsd', conteudoBase64: base64('<nfeProc/>') });

    expect(resultado).toEqual({ notaImportada: false });
  });

  it('resNFe manda ciência quando a nota ainda não foi capturada', async () => {
    const { useCase, enviarManifestacao, notasFiscaisRepositorio } = montarMocks();
    const xml = `<resNFe><chNFe>${CHAVE}</chNFe><CNPJ>1</CNPJ><xNome>x</xNome><dhEmi>2026-01-01T00:00:00-03:00</dhEmi><vNF>1</vNF></resNFe>`;

    await useCase.executar(EMPRESA_ID, { nsu: '2', schema: 'resNFe_v1.01.xsd', conteudoBase64: base64(xml) });

    expect(notasFiscaisRepositorio.buscarPorChave).toHaveBeenCalledWith(EMPRESA_ID, CHAVE);
    expect(enviarManifestacao.executar).toHaveBeenCalledWith(EMPRESA_ID, CHAVE);
  });

  it('resNFe NÃO manda ciência quando a nota já foi capturada (procNFe chegou antes)', async () => {
    const { useCase, enviarManifestacao, notasFiscaisRepositorio } = montarMocks();
    notasFiscaisRepositorio.buscarPorChave.mockResolvedValue({ id: 'nota-ja-capturada' });
    const xml = `<resNFe><chNFe>${CHAVE}</chNFe><CNPJ>1</CNPJ><xNome>x</xNome><dhEmi>2026-01-01T00:00:00-03:00</dhEmi><vNF>1</vNF></resNFe>`;

    await useCase.executar(EMPRESA_ID, { nsu: '2', schema: 'resNFe_v1.01.xsd', conteudoBase64: base64(xml) });

    expect(enviarManifestacao.executar).not.toHaveBeenCalled();
  });

  it('roteia resEvento/procEventoNFe pro RegistrarEventoRecebidoUseCase', async () => {
    const { useCase, registrarEventoRecebido } = montarMocks();
    const xml = `<resEvento><chNFe>${CHAVE}</chNFe><tpEvento>110111</tpEvento><nSeqEvento>1</nSeqEvento></resEvento>`;

    await useCase.executar(EMPRESA_ID, { nsu: '3', schema: 'resEvento_v1.01.xsd', conteudoBase64: base64(xml) });

    expect(registrarEventoRecebido.executar).toHaveBeenCalledWith(EMPRESA_ID, xml);
  });

  it('ignora schema desconhecido sem lançar', async () => {
    const { useCase, ingerirNotaFiscal, enviarManifestacao, registrarEventoRecebido } = montarMocks();

    await expect(useCase.executar(EMPRESA_ID, { nsu: '4', schema: 'algoNuncaVisto_v1.00.xsd', conteudoBase64: base64('<x/>') })).resolves.not.toThrow();

    expect(ingerirNotaFiscal.executar).not.toHaveBeenCalled();
    expect(enviarManifestacao.executar).not.toHaveBeenCalled();
    expect(registrarEventoRecebido.executar).not.toHaveBeenCalled();
  });
});
