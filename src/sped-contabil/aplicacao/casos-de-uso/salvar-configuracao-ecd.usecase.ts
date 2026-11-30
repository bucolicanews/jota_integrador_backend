import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { AuditoriaService } from '../../../common/auditoria/auditoria.service';
import { DadosSalvarConfiguracaoEcd, ECD_REPOSITORIO, EcdRepositorioPort } from '../portas/ecd-repositorio.port';

/** Dados cadastrais/fiscais exigidos pelo arquivo ECD (registros 0000/I010/I030) -- ver
 * GerarEcdUseCase. */
@Injectable()
export class SalvarConfiguracaoEcdUseCase {
  constructor(
    @Inject(ECD_REPOSITORIO) private readonly repositorio: EcdRepositorioPort,
    private readonly auditoria: AuditoriaService,
  ) {}

  async executar(dados: DadosSalvarConfiguracaoEcd): Promise<void> {
    if (dados.uf && !/^[A-Z]{2}$/.test(dados.uf)) {
      throw new BadRequestException('UF deve ter 2 letras maiúsculas (ex: SP)');
    }
    if (!/^\d{2}-\d{2}$/.test(dados.dataEncerramentoExercicioSocial)) {
      throw new BadRequestException('Data de encerramento do exercício social deve estar no formato MM-DD');
    }

    await this.repositorio.salvarConfiguracao(dados);

    await this.auditoria.registrar({
      usuarioId: dados.atualizadoPor,
      empresaId: dados.empresaId,
      acao: 'SALVAR_CONFIGURACAO_ECD',
      recurso: `configuracoes_ecd:${dados.empresaId}`,
      dadosNovos: dados,
    });
  }
}
