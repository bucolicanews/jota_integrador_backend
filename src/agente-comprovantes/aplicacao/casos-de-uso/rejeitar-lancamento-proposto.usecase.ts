import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { COMPROVANTES_REPOSITORIO, ComprovantesRepositorioPort } from '../portas/comprovantes-repositorio.port';

@Injectable()
export class RejeitarLancamentoPropostoUseCase {
  constructor(@Inject(COMPROVANTES_REPOSITORIO) private readonly comprovantes: ComprovantesRepositorioPort) {}

  async executar(id: string, empresaId: string, confirmadoPor: string): Promise<void> {
    const comprovante = await this.comprovantes.obterPorId(id);
    if (!comprovante || comprovante.empresaId !== empresaId) throw new NotFoundException('Comprovante não encontrado');
    if (comprovante.status !== 'aguardando_confirmacao') {
      throw new BadRequestException(`Comprovante está em status "${comprovante.status}" -- só dá pra rejeitar quando aguardando_confirmacao`);
    }

    await this.comprovantes.marcarRejeitado(id, confirmadoPor);
  }
}
