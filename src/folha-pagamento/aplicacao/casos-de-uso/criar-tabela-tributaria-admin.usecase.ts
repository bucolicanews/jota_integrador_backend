import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { DadosNovaTabelaTributaria, TABELAS_TRIBUTARIAS_ADMIN_REPOSITORIO, TabelaTributariaAdmin, TabelasTributariasAdminRepositorioPort } from '../portas/tabelas-tributarias-admin-repositorio.port';

/**
 * Cria uma NOVA vigência -- nunca edita faixas/parâmetros de uma vigência já existente (o
 * valor usado numa folha já calculada tem que continuar auditável do jeito que foi calculado).
 * Pra corrigir um valor, criar vigência nova com a data certa e encerrar a antiga via
 * `EncerrarVigenciaTabelaTributariaUseCase`.
 */
@Injectable()
export class CriarTabelaTributariaAdminUseCase {
  constructor(@Inject(TABELAS_TRIBUTARIAS_ADMIN_REPOSITORIO) private readonly repositorio: TabelasTributariasAdminRepositorioPort) {}

  async executar(dados: DadosNovaTabelaTributaria): Promise<TabelaTributariaAdmin> {
    if (dados.tipo === 'inss' && dados.faixas.length === 0) {
      throw new BadRequestException('Tabela INSS exige ao menos uma faixa');
    }
    if ((dados.tipo === 'fgts' || dados.tipo === 'inss_patronal') && typeof dados.parametros.aliquota_percentual !== 'number') {
      throw new BadRequestException(`Tabela ${dados.tipo} exige parametros.aliquota_percentual`);
    }
    if (dados.tipo === 'irrf' && dados.faixas.length === 0) {
      throw new BadRequestException('Tabela IRRF exige ao menos uma faixa');
    }
    return this.repositorio.criar(dados);
  }
}
