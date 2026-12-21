import { Inject, Injectable, Logger } from '@nestjs/common';
import { CFOPS_REPOSITORIO, CfopsRepositorioPort } from '../../../notas-fiscais/aplicacao/portas/cfops-repositorio.port';
import { DAS_REPOSITORIO, DasRepositorioPort } from '../../../das/aplicacao/portas/das-repositorio.port';
import { ESOCIAL_REPOSITORIO, EsocialRepositorioPort } from '../../../esocial/aplicacao/portas/esocial-repositorio.port';
import {
  CONFIGURACOES_LANCAMENTOS_FOLHA_REPOSITORIO,
  ConfiguracoesLancamentosFolhaRepositorioPort,
} from '../../../folha-pagamento/aplicacao/portas/configuracoes-lancamentos-folha-repositorio.port';
import {
  NOTAS_FISCAIS_EMITIDAS_REPOSITORIO,
  NotasFiscaisEmitidasRepositorioPort,
} from '../../../emissao-nfse/aplicacao/portas/notas-fiscais-emitidas-repositorio.port';
import { NOTAS_FISCAIS_REPOSITORIO, NotasFiscaisRepositorioPort } from '../../../notas-fiscais/aplicacao/portas/notas-fiscais-repositorio.port';
import { CONTRATOS_REPOSITORIO, ContratosRepositorioPort } from '../../../contratos/aplicacao/portas/contratos-repositorio.port';
import { PLANO_CONTAS_REPOSITORIO, PlanoContasRepositorioPort } from '../../../plano-de-contas/aplicacao/portas/plano-contas-repositorio.port';
import { ModeloPlanoContas } from '../../../plano-de-contas/dominio/modelos-plano-contas';
import { CONFIGURACAO_LANCAMENTOS_PADRAO } from '../../dominio/mapa-configuracao-lancamentos-padrao';

/**
 * Preenche as 6 configurações de lançamento automático (DAS, Notas Fiscais+CFOP, NFS-e,
 * Folha, eSocial, Contratos) com o mapeamento-padrão do modelo de plano de contas da
 * empresa -- reaproveita os `salvar...` já existentes de cada módulo, zero SQL novo.
 *
 * Disparado em dois lugares: automaticamente ao cadastrar empresa nova (logo após
 * `SemearPlanoContasUseCase`) e por um botão manual pra empresa já existente. Idempotente
 * -- cada `salvar` já substitui a config inteira da empresa, pode rodar de novo à vontade.
 *
 * Resolve código->id usando o plano de contas JÁ SEMEADO desta empresa -- se algum código
 * do mapa-padrão não existir ali (empresa semeada com versão anterior do modelo), aquele
 * bloco é pulado em silêncio (fica manual, igual hoje), nunca lança erro.
 */
@Injectable()
export class AplicarConfiguracaoLancamentosPadraoUseCase {
  private readonly logger = new Logger(AplicarConfiguracaoLancamentosPadraoUseCase.name);

  constructor(
    @Inject(PLANO_CONTAS_REPOSITORIO) private readonly planoContasRepositorio: PlanoContasRepositorioPort,
    @Inject(DAS_REPOSITORIO) private readonly dasRepositorio: DasRepositorioPort,
    @Inject(NOTAS_FISCAIS_REPOSITORIO) private readonly notasFiscaisRepositorio: NotasFiscaisRepositorioPort,
    @Inject(CFOPS_REPOSITORIO) private readonly cfopsRepositorio: CfopsRepositorioPort,
    @Inject(NOTAS_FISCAIS_EMITIDAS_REPOSITORIO) private readonly nfseRepositorio: NotasFiscaisEmitidasRepositorioPort,
    @Inject(CONFIGURACOES_LANCAMENTOS_FOLHA_REPOSITORIO) private readonly folhaRepositorio: ConfiguracoesLancamentosFolhaRepositorioPort,
    @Inject(ESOCIAL_REPOSITORIO) private readonly esocialRepositorio: EsocialRepositorioPort,
    @Inject(CONTRATOS_REPOSITORIO) private readonly contratosRepositorio: ContratosRepositorioPort,
  ) {}

  async executar(empresaId: string, modelo: ModeloPlanoContas, atualizadoPor: string): Promise<void> {
    const padrao = CONFIGURACAO_LANCAMENTOS_PADRAO[modelo];
    const contas = await this.planoContasRepositorio.listarPorEmpresa(empresaId);
    const idPorCodigo = new Map(contas.map((c) => [c.codigo, c.id]));
    const resolver = (codigo: string | undefined): string | undefined => (codigo ? idPorCodigo.get(codigo) : undefined);

    if (padrao.das) {
      const contaDebitoId = resolver(padrao.das.contaDebitoCodigo);
      const contaCreditoId = resolver(padrao.das.contaCreditoCodigo);
      if (contaDebitoId && contaCreditoId) {
        await this.dasRepositorio.salvarConfiguracaoLancamentos({ empresaId, contaDebitoId, contaCreditoId, atualizadoPor });
      } else {
        this.logger.warn(`[${empresaId}] DAS padrão não aplicado -- conta não encontrada no plano semeado (modelo ${modelo}).`);
      }
    }

    if (padrao.notasFiscais) {
      const contaPatrimonialEntradaId = resolver(padrao.notasFiscais.contaPatrimonialEntradaCodigo);
      const contaResultadoEntradaId = resolver(padrao.notasFiscais.contaResultadoEntradaCodigo);
      const contaPatrimonialSaidaId = resolver(padrao.notasFiscais.contaPatrimonialSaidaCodigo);
      const contaResultadoSaidaId = resolver(padrao.notasFiscais.contaResultadoSaidaCodigo);
      if (contaPatrimonialEntradaId && contaResultadoEntradaId && contaPatrimonialSaidaId && contaResultadoSaidaId) {
        const contaRecebimentoVistaId = resolver(padrao.notasFiscais.contaBancoCodigo) ?? resolver(padrao.notasFiscais.contaCaixaCodigo) ?? null;
        await this.notasFiscaisRepositorio.salvarConfiguracaoLancamentos({
          empresaId,
          contaPatrimonialEntradaId,
          contaResultadoEntradaId,
          contaPatrimonialSaidaId,
          contaResultadoSaidaId,
          contaRecebimentoVistaId,
          contaImpostosRecuperarId: resolver(padrao.notasFiscais.contaImpostosRecuperarCodigo) ?? null,
          atualizadoPor,
        });
      } else {
        this.logger.warn(`[${empresaId}] Notas Fiscais padrão não aplicado -- conta não encontrada no plano semeado (modelo ${modelo}).`);
      }
    }

    for (const item of padrao.cfops ?? []) {
      const contaDebitoId = resolver(item.contaDebitoCodigo);
      if (contaDebitoId) {
        await this.cfopsRepositorio.salvarConfiguracao({ empresaId, cfop: item.cfop, contaDebitoId, atualizadoPor });
      } else {
        this.logger.warn(`[${empresaId}] CFOP ${item.cfop} padrão não aplicado -- conta não encontrada no plano semeado (modelo ${modelo}).`);
      }
    }

    if (padrao.nfse) {
      const contaAtivoId = resolver(padrao.nfse.contaAtivoCodigo);
      const contaReceitaId = resolver(padrao.nfse.contaReceitaCodigo);
      if (contaAtivoId && contaReceitaId) {
        const contaCaixaId = resolver(padrao.nfse.contaBancoCodigo) ?? resolver(padrao.nfse.contaCaixaCodigo) ?? null;
        await this.nfseRepositorio.salvarConfiguracaoLancamentos({ empresaId, contaAtivoId, contaReceitaId, contaCaixaId, atualizadoPor });
      } else {
        this.logger.warn(`[${empresaId}] NFS-e padrão não aplicado -- conta não encontrada no plano semeado (modelo ${modelo}).`);
      }
    }

    if (padrao.folha) {
      const contaDespesaSalarioId = resolver(padrao.folha.contaDespesaSalarioCodigo);
      const contaPassivoSalarioAPagarId = resolver(padrao.folha.contaPassivoSalarioAPagarCodigo);
      const contaDespesaInssId = resolver(padrao.folha.contaDespesaInssCodigo);
      const contaPassivoInssId = resolver(padrao.folha.contaPassivoInssCodigo);
      if (contaDespesaSalarioId && contaPassivoSalarioAPagarId && contaDespesaInssId && contaPassivoInssId) {
        await this.folhaRepositorio.salvar({
          empresaId,
          contaDespesaSalarioId,
          contaPassivoSalarioAPagarId,
          contaDespesaInssId,
          contaPassivoInssId,
          contaDespesaIrrfId: resolver(padrao.folha.contaDespesaIrrfCodigo) ?? null,
          contaPassivoIrrfId: resolver(padrao.folha.contaPassivoIrrfCodigo) ?? null,
          contaDespesaFgtsId: resolver(padrao.folha.contaDespesaFgtsCodigo) ?? null,
          contaPassivoFgtsId: resolver(padrao.folha.contaPassivoFgtsCodigo) ?? null,
          contaDespesaInssPatronalId: resolver(padrao.folha.contaDespesaInssPatronalCodigo) ?? null,
          contaPassivoInssPatronalId: resolver(padrao.folha.contaPassivoInssPatronalCodigo) ?? null,
          atualizadoPor,
        });
      } else {
        this.logger.warn(`[${empresaId}] Folha padrão não aplicado -- conta não encontrada no plano semeado (modelo ${modelo}).`);
      }
    }

    if (padrao.esocial) {
      const contaDespesaSalarioId = resolver(padrao.esocial.contaDespesaSalarioCodigo);
      const contaDespesaProLaboreId = resolver(padrao.esocial.contaDespesaProLaboreCodigo);
      const contaDespesaInssId = resolver(padrao.esocial.contaDespesaInssCodigo);
      const contaPassivoInssId = resolver(padrao.esocial.contaPassivoInssCodigo);
      const contaPassivoSalarioAPagarId = resolver(padrao.esocial.contaPassivoSalarioAPagarCodigo);
      const contaPassivoProLaboreAPagarId = resolver(padrao.esocial.contaPassivoProLaboreAPagarCodigo);
      if (
        contaDespesaSalarioId &&
        contaDespesaProLaboreId &&
        contaDespesaInssId &&
        contaPassivoInssId &&
        contaPassivoSalarioAPagarId &&
        contaPassivoProLaboreAPagarId
      ) {
        await this.esocialRepositorio.salvarConfiguracaoLancamentos({
          empresaId,
          contaDespesaSalarioId,
          contaDespesaProLaboreId,
          contaDespesaInssId,
          contaPassivoInssId,
          contaPassivoSalarioAPagarId,
          contaPassivoProLaboreAPagarId,
          contaDespesaFgtsId: resolver(padrao.esocial.contaDespesaFgtsCodigo) ?? null,
          contaPassivoFgtsId: resolver(padrao.esocial.contaPassivoFgtsCodigo) ?? null,
          atualizadoPor,
        });
      } else {
        this.logger.warn(`[${empresaId}] eSocial padrão não aplicado -- conta não encontrada no plano semeado (modelo ${modelo}).`);
      }
    }

    if (padrao.contratos) {
      // SEM "?? null" -- `salvarConfiguracao` trata `undefined` como "preserva o que já
      // existe" e `null` como "apaga o campo" (repositório faz merge). Código não resolvido
      // (empresa com plano de contas fora do padrão, ex: numeração sem o nível .001) tem que
      // virar `undefined`, nunca `null`, senão zera config manual que já estava certa.
      await this.contratosRepositorio.salvarConfiguracao(empresaId, {
        contaPatrimonialReceberId: resolver(padrao.contratos.contaPatrimonialReceberCodigo),
        contaResultadoReceitaId: resolver(padrao.contratos.contaResultadoReceitaCodigo),
        contaPatrimonialPagarId: resolver(padrao.contratos.contaPatrimonialPagarCodigo),
        contaResultadoDespesaId: resolver(padrao.contratos.contaResultadoDespesaCodigo),
      });
    }
  }
}
