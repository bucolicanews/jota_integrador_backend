import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { AuditoriaService } from '../../../common/auditoria/auditoria.service';
import { CONTAS_RECEBER_REPOSITORIO, ContasReceberRepositorioPort } from '../portas/contas-receber-repositorio.port';

/** Chamado pelo frontend logo depois que "Gerar nota" cria o rascunho (CriarRascunhoNfseUseCase) com sucesso -- 2 chamadas HTTP separadas, não uma transação única (módulos diferentes, acoplamento fraco de propósito). */
@Injectable()
export class VincularNotaFiscalEmitidaUseCase {
  constructor(
    @Inject(CONTAS_RECEBER_REPOSITORIO) private readonly repositorio: ContasReceberRepositorioPort,
    private readonly auditoria: AuditoriaService,
  ) {}

  async executar(id: string, empresaId: string, notaFiscalEmitidaId: string, usuarioId: string): Promise<void> {
    const conta = await this.repositorio.obterPorId(id);
    if (!conta || conta.empresaId !== empresaId) {
      throw new NotFoundException('Conta a receber não encontrada');
    }
    if (conta.notaFiscalEmitidaId) {
      throw new BadRequestException('Esta conta já tem uma NFS-e vinculada');
    }

    await this.repositorio.vincularNotaFiscalEmitida(id, notaFiscalEmitidaId);

    await this.auditoria.registrar({
      usuarioId,
      empresaId,
      acao: 'VINCULAR_NOTA_FISCAL_EMITIDA',
      recurso: `contas_receber:${id}`,
      dadosNovos: { notaFiscalEmitidaId },
    });
  }
}
