import { RegistrarEventoRecebidoUseCase } from './registrar-evento-recebido.usecase';

const EMPRESA_ID = 'empresa-1';
const CHAVE = '35261200000000000000550010000001231000001230';

function montarMocks() {
  const notasFiscaisRepositorio = {
    buscarPorChave: jest.fn().mockResolvedValue(null),
    registrarEventoRecebido: jest.fn().mockResolvedValue(undefined),
    marcarCancelada: jest.fn().mockResolvedValue(undefined),
  };
  const storage = { armazenar: jest.fn().mockResolvedValue('empresa-1/ref.xml') };

  const useCase = new RegistrarEventoRecebidoUseCase(notasFiscaisRepositorio as never, storage as never);
  return { useCase, notasFiscaisRepositorio, storage };
}

describe('RegistrarEventoRecebidoUseCase', () => {
  it('cancelamento (110111) com nota já capturada marca cancelada_em', async () => {
    const { useCase, notasFiscaisRepositorio } = montarMocks();
    notasFiscaisRepositorio.buscarPorChave.mockResolvedValue({ id: 'nota-1' });
    const xml = `<resEvento><chNFe>${CHAVE}</chNFe><tpEvento>110111</tpEvento><nSeqEvento>1</nSeqEvento><dhEvento>2026-12-08T09:00:00-03:00</dhEvento></resEvento>`;

    await useCase.executar(EMPRESA_ID, xml);

    expect(notasFiscaisRepositorio.registrarEventoRecebido).toHaveBeenCalledWith(
      expect.objectContaining({ empresaId: EMPRESA_ID, notaFiscalId: 'nota-1', chaveAcesso: CHAVE, tipoEvento: '110111' }),
    );
    expect(notasFiscaisRepositorio.marcarCancelada).toHaveBeenCalledWith('nota-1', '2026-12-08T09:00:00-03:00');
  });

  it('carta de correção (110110) só loga em notas_fiscais_eventos, nunca marca cancelada', async () => {
    const { useCase, notasFiscaisRepositorio } = montarMocks();
    notasFiscaisRepositorio.buscarPorChave.mockResolvedValue({ id: 'nota-1' });
    const xml = `<resEvento><chNFe>${CHAVE}</chNFe><tpEvento>110110</tpEvento><nSeqEvento>1</nSeqEvento></resEvento>`;

    await useCase.executar(EMPRESA_ID, xml);

    expect(notasFiscaisRepositorio.registrarEventoRecebido).toHaveBeenCalled();
    expect(notasFiscaisRepositorio.marcarCancelada).not.toHaveBeenCalled();
  });

  it('evento órfão (nota ainda não capturada) não lança -- grava com notaFiscalId null', async () => {
    const { useCase, notasFiscaisRepositorio } = montarMocks();
    const xml = `<resEvento><chNFe>${CHAVE}</chNFe><tpEvento>110111</tpEvento><nSeqEvento>1</nSeqEvento></resEvento>`;

    await expect(useCase.executar(EMPRESA_ID, xml)).resolves.not.toThrow();

    expect(notasFiscaisRepositorio.registrarEventoRecebido).toHaveBeenCalledWith(expect.objectContaining({ notaFiscalId: null }));
    expect(notasFiscaisRepositorio.marcarCancelada).not.toHaveBeenCalled();
  });
});
