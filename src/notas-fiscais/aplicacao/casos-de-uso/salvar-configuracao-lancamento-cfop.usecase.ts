import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { AuditoriaService } from '../../../common/auditoria/auditoria.service';
import { PLANO_CONTAS_REPOSITORIO, PlanoContasRepositorioPort } from '../../../plano-de-contas/aplicacao/portas/plano-contas-repositorio.port';
import { CFOPS_REPOSITORIO, CfopsRepositorioPort, DadosSalvarConfiguracaoLancamentoCfop } from '../portas/cfops-repositorio.port';

/** Conta de débito escolhida pelo contador pra um CFOP de compra específico -- usada por
 * AprovarNotaFiscalUseCase. Sem essa config, aprovar uma nota com esse CFOP falha com erro
 * nomeado (nunca lança numa conta chute). */
@Injectable()
export class SalvarConfiguracaoLancamentoCfopUseCase {
  constructor(
    @Inject(CFOPS_REPOSITORIO) private readonly repositorio: CfopsRepositorioPort,
    @Inject(PLANO_CONTAS_REPOSITORIO) private readonly planoContas: PlanoContasRepositorioPort,
    private readonly auditoria: AuditoriaService,
  ) {}

  async executar(dados: DadosSalvarConfiguracaoLancamentoCfop): Promise<void> {
    const cfop = await this.repositorio.buscarNoCatalogo(dados.cfop);
    if (!cfop) {
      throw new NotFoundException(`CFOP "${dados.cfop}" não encontrado no catálogo`);
    }

    const conta = await this.planoContas.buscarPorId(dados.contaDebitoId);
    if (!conta || conta.empresaId !== dados.empresaId) {
      throw new NotFoundException('Conta contábil não encontrada');
    }
    if (conta.sintetica) {
      throw new BadRequestException('Conta sintética não recebe lançamento direto');
    }
    if (!['despesa', 'custo', 'ativo'].includes(conta.grupo)) {
      throw new BadRequestException(`Esperava uma conta do grupo "despesa", "custo" ou "ativo", recebeu "${conta.grupo}"`);
    }

    await this.repositorio.salvarConfiguracao(dados);

    await this.auditoria.registrar({
      usuarioId: dados.atualizadoPor,
      empresaId: dados.empresaId,
      acao: 'SALVAR_CONFIGURACAO_LANCAMENTO_CFOP',
      recurso: `configuracoes_lancamento_cfop:${dados.empresaId}:${dados.cfop}`,
      dadosNovos: dados,
    });
  }
}
