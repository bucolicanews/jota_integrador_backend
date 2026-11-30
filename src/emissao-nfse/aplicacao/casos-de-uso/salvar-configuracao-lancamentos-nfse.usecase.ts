import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { AuditoriaService } from '../../../common/auditoria/auditoria.service';
import { PLANO_CONTAS_REPOSITORIO, PlanoContasRepositorioPort } from '../../../plano-de-contas/aplicacao/portas/plano-contas-repositorio.port';
import {
  DadosSalvarConfiguracaoLancamentosNfse,
  NOTAS_FISCAIS_EMITIDAS_REPOSITORIO,
  NotasFiscaisEmitidasRepositorioPort,
} from '../portas/notas-fiscais-emitidas-repositorio.port';

/** Contas escolhidas pelo contador pro lançamento automático da emissão de NFS-e (sempre
 * Débito ativo "a receber"/Crédito receita -- emissão própria é sempre venda de serviço,
 * nunca tem o par entrada/saída de notas-fiscais capturadas). Mesma validação de
 * CriarContaReceberUseCase. */
@Injectable()
export class SalvarConfiguracaoLancamentosNfseUseCase {
  constructor(
    @Inject(NOTAS_FISCAIS_EMITIDAS_REPOSITORIO) private readonly repositorio: NotasFiscaisEmitidasRepositorioPort,
    @Inject(PLANO_CONTAS_REPOSITORIO) private readonly planoContas: PlanoContasRepositorioPort,
    private readonly auditoria: AuditoriaService,
  ) {}

  async executar(dados: DadosSalvarConfiguracaoLancamentosNfse): Promise<void> {
    await this.validarConta(dados.empresaId, dados.contaAtivoId, 'ativo');
    await this.validarConta(dados.empresaId, dados.contaReceitaId, 'receita');
    if (dados.contaCaixaId) {
      await this.validarContaCaixaBanco(dados.empresaId, dados.contaCaixaId);
    }

    await this.repositorio.salvarConfiguracaoLancamentos(dados);

    await this.auditoria.registrar({
      usuarioId: dados.atualizadoPor,
      empresaId: dados.empresaId,
      acao: 'SALVAR_CONFIGURACAO_LANCAMENTOS_NFSE',
      recurso: `configuracoes_lancamentos_nfse_emitida:${dados.empresaId}`,
      dadosNovos: dados,
    });
  }

  private async validarConta(empresaId: string, contaId: string, grupoEsperado: 'ativo' | 'receita'): Promise<void> {
    const conta = await this.planoContas.buscarPorId(contaId);
    if (!conta || conta.empresaId !== empresaId) {
      throw new NotFoundException('Conta contábil não encontrada');
    }
    if (conta.sintetica) {
      throw new BadRequestException('Conta sintética não recebe lançamento direto');
    }
    if (conta.grupo !== grupoEsperado) {
      throw new BadRequestException(`Esperava uma conta do grupo "${grupoEsperado}", recebeu "${conta.grupo}"`);
    }
  }

  private async validarContaCaixaBanco(empresaId: string, contaId: string): Promise<void> {
    const conta = await this.planoContas.buscarPorId(contaId);
    if (!conta || conta.empresaId !== empresaId) {
      throw new NotFoundException('Conta contábil não encontrada');
    }
    if (conta.sintetica) {
      throw new BadRequestException('Conta sintética não recebe lançamento direto');
    }
    if (!conta.contaCaixaBanco) {
      throw new BadRequestException('A conta de recebimento à vista precisa estar marcada como Caixa/Banco no plano de contas');
    }
  }
}
