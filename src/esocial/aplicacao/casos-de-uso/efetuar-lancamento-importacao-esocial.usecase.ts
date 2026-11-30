import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { AuditoriaService } from '../../../common/auditoria/auditoria.service';
import { GerarTitulosFolhaEsocialService } from '../../dominio/gerar-titulos-folha-esocial.service';
import { ESOCIAL_REPOSITORIO, EsocialRepositorioPort } from '../portas/esocial-repositorio.port';

/** Gera os títulos "Folha -- ..." de uma importação que ficou em status sem_lancamento
 * (confirmada antes de existir configuração de contas) -- mesma lógica de
 * ImportarRemuneracaoEsocialUseCase quando a config já existe na hora de confirmar, só que
 * usando os totais já cacheados na importação (nunca reprocessa XML, que nem é guardado). */
@Injectable()
export class EfetuarLancamentoImportacaoEsocialUseCase {
  constructor(
    @Inject(ESOCIAL_REPOSITORIO) private readonly repositorio: EsocialRepositorioPort,
    private readonly gerarTitulosFolha: GerarTitulosFolhaEsocialService,
    private readonly auditoria: AuditoriaService,
  ) {}

  async executar(importacaoId: string, empresaId: string, usuarioId: string): Promise<{ contasPagarIds: string[] }> {
    const importacao = await this.repositorio.obterImportacaoPorId(importacaoId);
    if (!importacao || importacao.empresaId !== empresaId) {
      throw new NotFoundException('Importação do eSocial não encontrada');
    }
    if (importacao.status === 'com_lancamento') {
      throw new BadRequestException('Esta importação já tem lançamento -- nada a fazer');
    }

    const configuracao = await this.repositorio.buscarConfiguracaoLancamentos(empresaId);
    if (!configuracao) {
      throw new BadRequestException('Configure as contas de lançamento do eSocial antes de efetuar o lançamento (Configurações > eSocial)');
    }

    const contasPagarIds = await this.gerarTitulosFolha.executar({
      empresaId,
      competencia: importacao.competencia,
      config: configuracao,
      brutoSalarios: importacao.brutoSalarios,
      brutoProLabore: importacao.brutoProLabore,
      totalInss: importacao.totalInss,
      totalFgts: importacao.totalFgts,
      criadoPor: usuarioId,
    });

    await this.repositorio.marcarImportacaoComLancamento(importacaoId);

    await this.auditoria.registrar({
      usuarioId,
      empresaId,
      acao: 'EFETUAR_LANCAMENTO_IMPORTACAO_ESOCIAL',
      recurso: `importacoes_esocial:${importacaoId}`,
      dadosNovos: { competencia: importacao.competencia, contasPagarIds },
    });

    return { contasPagarIds };
  }
}
