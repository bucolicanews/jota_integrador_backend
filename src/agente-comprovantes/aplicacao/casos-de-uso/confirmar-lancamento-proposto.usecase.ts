import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { GerarLancamentoComprovanteService } from '../../dominio/gerar-lancamento-comprovante.service';
import { COMPROVANTES_REPOSITORIO, ComprovantesRepositorioPort } from '../portas/comprovantes-repositorio.port';

@Injectable()
export class ConfirmarLancamentoPropostoUseCase {
  constructor(
    @Inject(COMPROVANTES_REPOSITORIO) private readonly comprovantes: ComprovantesRepositorioPort,
    private readonly gerarLancamento: GerarLancamentoComprovanteService,
  ) {}

  async executar(id: string, empresaId: string, confirmadoPor: string): Promise<string> {
    const comprovante = await this.comprovantes.obterPorId(id);
    if (!comprovante || comprovante.empresaId !== empresaId) throw new NotFoundException('Comprovante não encontrado');
    if (comprovante.status !== 'aguardando_confirmacao') {
      throw new BadRequestException(`Comprovante está em status "${comprovante.status}" -- só dá pra confirmar quando aguardando_confirmacao`);
    }
    if (!comprovante.contaDebitoId) {
      throw new BadRequestException('Escolha a conta de despesa (reclassificar) antes de confirmar -- categoria sem mapeamento');
    }

    const lancamentoId = await this.gerarLancamento.executar(comprovante, confirmadoPor);
    await this.comprovantes.marcarConfirmado(id, lancamentoId, confirmadoPor);
    return lancamentoId;
  }
}
