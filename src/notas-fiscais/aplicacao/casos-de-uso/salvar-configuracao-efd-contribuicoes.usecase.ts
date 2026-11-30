import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { AuditoriaService } from '../../../common/auditoria/auditoria.service';
import { validarCpf } from '../../../contadores/dominio/contador';
import { DadosSalvarConfiguracaoEfdContribuicoes, EFD_CONTRIBUICOES_REPOSITORIO, EfdContribuicoesRepositorioPort } from '../portas/efd-contribuicoes-repositorio.port';

/** Dados cadastrais/fiscais exigidos pelo arquivo EFD Contribuições (registros
 * 0000/0100/0110/0140, Guia Prático v1.35) -- ver GerarEfdContribuicoesUseCase. */
@Injectable()
export class SalvarConfiguracaoEfdContribuicoesUseCase {
  constructor(
    @Inject(EFD_CONTRIBUICOES_REPOSITORIO) private readonly repositorio: EfdContribuicoesRepositorioPort,
    private readonly auditoria: AuditoriaService,
  ) {}

  async executar(dados: DadosSalvarConfiguracaoEfdContribuicoes): Promise<void> {
    if (dados.uf && !/^[A-Z]{2}$/.test(dados.uf)) {
      throw new BadRequestException('UF deve ter 2 letras maiúsculas (ex: SP)');
    }
    if (dados.contabilistaCpf && !validarCpf(dados.contabilistaCpf)) {
      throw new BadRequestException('CPF do contabilista inválido');
    }
    if (dados.contabilistaNome && !dados.contabilistaCrc) {
      throw new BadRequestException('Informe o CRC do contabilista');
    }

    await this.repositorio.salvarConfiguracao(dados);

    await this.auditoria.registrar({
      usuarioId: dados.atualizadoPor,
      empresaId: dados.empresaId,
      acao: 'SALVAR_CONFIGURACAO_EFD_CONTRIBUICOES',
      recurso: `configuracoes_efd_contribuicoes:${dados.empresaId}`,
      dadosNovos: dados,
    });
  }
}
