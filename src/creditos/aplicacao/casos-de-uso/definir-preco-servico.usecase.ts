import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { PrecoServico, SERVICOS_COM_PRECO_CONFIGURAVEL } from '../../dominio/preco-servico';
import { PRECOS_SERVICOS_REPOSITORIO, PrecosServicosRepositorioPort } from '../portas/precos-servicos-repositorio.port';

@Injectable()
export class DefinirPrecoServicoUseCase {
  constructor(
    @Inject(PRECOS_SERVICOS_REPOSITORIO) private readonly repositorio: PrecosServicosRepositorioPort,
  ) {}

  async executar(servicoCodigo: string, quantidadeCreditos: number, atualizadoPor: string): Promise<PrecoServico> {
    if (!(SERVICOS_COM_PRECO_CONFIGURAVEL as readonly string[]).includes(servicoCodigo)) {
      throw new BadRequestException(`Serviço "${servicoCodigo}" não está no catálogo de preço configurável`);
    }
    if (quantidadeCreditos < 0) {
      throw new BadRequestException('quantidadeCreditos não pode ser negativo');
    }
    return this.repositorio.definirPreco(servicoCodigo, quantidadeCreditos, atualizadoPor);
  }
}
