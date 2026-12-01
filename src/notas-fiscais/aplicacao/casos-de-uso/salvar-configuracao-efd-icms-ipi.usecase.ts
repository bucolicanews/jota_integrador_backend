import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { AuditoriaService } from '../../../common/auditoria/auditoria.service';
import { DadosSalvarConfiguracaoEfdIcmsIpi, EFD_ICMS_IPI_REPOSITORIO, EfdIcmsIpiRepositorioPort } from '../portas/efd-icms-ipi-repositorio.port';

/** Dados cadastrais/fiscais exigidos pelo arquivo EFD ICMS/IPI (registro 0000, Guia
 * Prático v3.2.3) -- ver GerarEfdIcmsIpiUseCase. */
@Injectable()
export class SalvarConfiguracaoEfdIcmsIpiUseCase {
  constructor(
    @Inject(EFD_ICMS_IPI_REPOSITORIO) private readonly repositorio: EfdIcmsIpiRepositorioPort,
    private readonly auditoria: AuditoriaService,
  ) {}

  async executar(dados: DadosSalvarConfiguracaoEfdIcmsIpi): Promise<void> {
    if (dados.uf && !/^[A-Z]{2}$/.test(dados.uf)) {
      throw new BadRequestException('UF deve ter 2 letras maiúsculas (ex: SP)');
    }

    await this.repositorio.salvarConfiguracao(dados);

    await this.auditoria.registrar({
      usuarioId: dados.atualizadoPor,
      empresaId: dados.empresaId,
      acao: 'SALVAR_CONFIGURACAO_EFD_ICMS_IPI',
      recurso: `configuracoes_efd_icms_ipi:${dados.empresaId}`,
      dadosNovos: dados,
    });
  }
}
