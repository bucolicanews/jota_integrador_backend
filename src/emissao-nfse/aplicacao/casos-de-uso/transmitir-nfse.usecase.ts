import { BadRequestException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { AuditoriaService } from '../../../common/auditoria/auditoria.service';
import { CREDITOS_REPOSITORIO, CreditosRepositorioPort, SaldoInsuficienteError } from '../../../creditos/aplicacao/portas/creditos-repositorio.port';
import { EstornarCreditosUseCase } from '../../../creditos/aplicacao/casos-de-uso/estornar-creditos.usecase';
import { ObterPrecoServicoUseCase } from '../../../creditos/aplicacao/casos-de-uso/obter-preco-servico.usecase';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { parseXmlNfse } from '../../../notas-servico/dominio/parser-xml-nfse';
import { NotaFiscalEmitida } from '../../dominio/nota-fiscal-emitida';
import { AdnTransmissorClient } from '../../infraestrutura/adn-transmissor.client';
import { StorageNfseEmitidaService } from '../../infraestrutura/storage-nfse-emitida.service';
import { GerarLancamentoNfseEmitidaService } from '../../dominio/gerar-lancamento-nfse-emitida.service';
import { NOTAS_FISCAIS_EMITIDAS_REPOSITORIO, NotasFiscaisEmitidasRepositorioPort } from '../portas/notas-fiscais-emitidas-repositorio.port';

const CODIGO_SERVICO_PRECO = 'EMISSAO_NFSE';

/**
 * Passos 7-10 da saga original (checa preço configurável -> debita se >0 -> transmite à
 * Sefin Nacional, SÍNCRONO -- resposta já traz a NFS-e definitiva ou os erros, nunca
 * protocolo pra consultar depois -> estorna crédito se falhar -> registra resultado +
 * audita). Ação SEMPRE manual e explícita (decisão do usuário) -- nunca disparada
 * automaticamente por `CriarRascunhoNfseUseCase`, nem depois do credenciamento liberar.
 * Reexecutável: pode ser chamado de novo sobre a mesma nota em 'rascunho' ou
 * 'falha_transmissao' (retry), nunca sobre 'emitida'/'cancelada'/'substituida'.
 */
@Injectable()
export class TransmitirNfseUseCase {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    @Inject(NOTAS_FISCAIS_EMITIDAS_REPOSITORIO) private readonly notasEmitidasRepositorio: NotasFiscaisEmitidasRepositorioPort,
    @Inject(CREDITOS_REPOSITORIO) private readonly creditosRepositorio: CreditosRepositorioPort,
    private readonly estornarCreditos: EstornarCreditosUseCase,
    private readonly obterPrecoServico: ObterPrecoServicoUseCase,
    private readonly adnTransmissor: AdnTransmissorClient,
    private readonly storage: StorageNfseEmitidaService,
    private readonly gerarLancamento: GerarLancamentoNfseEmitidaService,
    private readonly auditoria: AuditoriaService,
  ) {}

  async executar(notaId: string, empresaId: string, usuarioId: string | null = null): Promise<NotaFiscalEmitida> {
    const nota = await this.notasEmitidasRepositorio.buscarPorId(notaId, empresaId);
    if (!nota) {
      throw new NotFoundException('NFS-e emitida não encontrada');
    }
    if (nota.situacao !== 'rascunho' && nota.situacao !== 'falha_transmissao') {
      throw new BadRequestException(`Só é possível transmitir NFS-e em "rascunho" ou "falha_transmissao" (atual: "${nota.situacao}")`);
    }

    const empresa = await this.empresasRepositorio.buscarPorId(empresaId);
    if (!empresa) {
      throw new NotFoundException('Empresa não encontrada');
    }

    const xmlAssinado = await this.storage.baixar(nota.xmlDpsAssinadoRef);

    const quantidadeCreditos = await this.obterPrecoServico.executar(CODIGO_SERVICO_PRECO);
    const precisaDebitar = quantidadeCreditos > 0 && empresa.tipo !== 'interna_plataforma';
    const motivoCredito = `Emissão NFS-e série ${nota.serie} nº ${nota.numeroDps}`;

    if (precisaDebitar) {
      try {
        await this.creditosRepositorio.debitar(empresa.contadorId, empresaId, CODIGO_SERVICO_PRECO, quantidadeCreditos, motivoCredito);
      } catch (erro) {
        if (erro instanceof SaldoInsuficienteError) {
          throw new ForbiddenException('Saldo de créditos insuficiente pra transmitir NFS-e');
        }
        throw erro;
      }
    }

    const resultado = await this.adnTransmissor.transmitir(empresaId, xmlAssinado);

    if (!resultado.sucesso) {
      if (precisaDebitar) {
        await this.estornarCreditos.executar(empresa.contadorId, empresaId, quantidadeCreditos, `${motivoCredito} falhou na transmissão ao ADN`);
      }

      const notaAtualizada = await this.notasEmitidasRepositorio.registrarResultadoTransmissao(notaId, {
        situacao: 'falha_transmissao',
        chaveAcesso: null,
        numeroNfse: null,
        xmlNfseRef: null,
        errosTransmissao: resultado.erros ?? null,
      });

      await this.auditoria.registrar({
        usuarioId: null,
        empresaId,
        acao: 'TRANSMITIR_NFSE_FALHA',
        recurso: `notas_fiscais_emitidas:${notaId}`,
        dadosNovos: { idDps: nota.idDps, erros: resultado.erros },
      });

      throw new BadRequestException({ message: 'Transmissão da NFS-e ao ADN falhou', erros: resultado.erros });
    }

    const nfseExtraida = parseXmlNfse(resultado.nfseXml!);
    const xmlNfseRef = await this.storage.armazenar(empresaId, 'nfse', resultado.nfseXml!);

    const notaAtualizada = await this.notasEmitidasRepositorio.registrarResultadoTransmissao(notaId, {
      situacao: 'emitida',
      chaveAcesso: nfseExtraida.chaveAcesso,
      numeroNfse: nfseExtraida.numeroNfse,
      xmlNfseRef,
      errosTransmissao: null,
    });

    // O ADN só substitui de fato (auto-cancela a nota antiga) quando ESTA transmissão
    // confirma com sucesso -- nunca na criação do rascunho (ver dominio/nota-fiscal-emitida.ts).
    if (nota.substituiNfseEmitidaId) {
      await this.notasEmitidasRepositorio.marcarCanceladaOuSubstituida(nota.substituiNfseEmitidaId, 'substituida', notaAtualizada.id);
    }

    await this.auditoria.registrar({
      usuarioId: null,
      empresaId,
      acao: 'TRANSMITIR_NFSE',
      recurso: `notas_fiscais_emitidas:${notaId}`,
      dadosNovos: { chaveAcesso: notaAtualizada.chaveAcesso, numeroNfse: notaAtualizada.numeroNfse },
    });

    try {
      const configuracaoLancamento = await this.notasEmitidasRepositorio.buscarConfiguracaoLancamentos(empresaId);
      if (configuracaoLancamento && usuarioId) {
        // Sempre 'aprazo' -- transmissão é síncrona e automática, não há contador presente
        // nesse momento pra confirmar se o cliente já pagou à vista.
        await this.gerarLancamento.executar(notaAtualizada, configuracaoLancamento, usuarioId, 'aprazo');
        await this.notasEmitidasRepositorio.marcarLancamentoEfetuado(notaId);
      }
    } catch {
      // Best-effort: a transmissão já foi confirmada com sucesso ao ADN, o lançamento
      // automático que falhar fica recuperável depois via botão manual "Efetuar lançamento".
    }

    return notaAtualizada;
  }
}
