import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { AuditoriaService } from '../../../common/auditoria/auditoria.service';
import { CONTAS_RECEBER_REPOSITORIO, ContasReceberRepositorioPort } from '../portas/contas-receber-repositorio.port';

@Injectable()
export class ExcluirContaReceberUseCase {
  constructor(
    @Inject(CONTAS_RECEBER_REPOSITORIO) private readonly repositorio: ContasReceberRepositorioPort,
    private readonly auditoria: AuditoriaService,
  ) {}

  async executar(id: string, empresaId: string, usuarioId: string): Promise<void> {
    const conta = await this.repositorio.obterPorId(id);
    if (!conta || conta.empresaId !== empresaId) {
      throw new NotFoundException('Conta a receber não encontrada');
    }
    if (!conta.cancelada) {
      throw new BadRequestException('Só é possível excluir uma conta a receber cancelada -- cancele antes de excluir.');
    }
    if (conta.valorRecebido > 0) {
      throw new BadRequestException('Conta já tem recebimento registrado -- estorne o(s) recebimento(s) antes de excluir.');
    }

    await this.repositorio.excluir(id);

    await this.auditoria.registrar({
      usuarioId,
      empresaId,
      acao: 'EXCLUIR_CONTA_RECEBER',
      recurso: `contas_receber:${id}`,
      dadosAntigos: { clienteNome: conta.clienteNome, valorTotal: conta.valorTotal },
    });
  }
}
