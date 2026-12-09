import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { GerarTitulosFolhaService, ItemFolhaParaTitulo } from '../../dominio/gerar-titulos-folha.service';
import { CONFIGURACOES_LANCAMENTOS_FOLHA_REPOSITORIO, ConfiguracoesLancamentosFolhaRepositorioPort } from '../portas/configuracoes-lancamentos-folha-repositorio.port';
import { FOLHA_PAGAMENTO_REPOSITORIO, FolhaPagamento, FolhaPagamentoRepositorioPort } from '../portas/folha-pagamento-repositorio.port';
import { FUNCIONARIOS_REPOSITORIO, FuncionariosRepositorioPort } from '../portas/funcionarios-repositorio.port';
import { RUBRICAS_FOLHA_REPOSITORIO, RubricasFolhaRepositorioPort } from '../portas/rubricas-folha-repositorio.port';

/**
 * Fecha a folha (gera os títulos a pagar) OU, se a empresa ainda não configurou
 * `configuracoes_lancamentos_folha`, marca `sem_lancamento` (mesma UX de
 * `ImportarRemuneracaoEsocialUseCase`). Idempotente de propósito -- chamar de novo pra uma
 * folha `sem_lancamento` depois de configurar faz o replay (gera os títulos agora); chamar
 * de novo pra uma folha já `com_lancamento` é no-op (retorna como está, nunca duplica
 * título). Por isso não existe um `EfetuarLancamentoFolhaUseCase` separado como o eSocial
 * tem -- pra folha, "fechar" e "tentar de novo depois de configurar" são a mesma operação.
 */
@Injectable()
export class FecharFolhaMensalUseCase {
  constructor(
    @Inject(FOLHA_PAGAMENTO_REPOSITORIO) private readonly folhaRepo: FolhaPagamentoRepositorioPort,
    @Inject(CONFIGURACOES_LANCAMENTOS_FOLHA_REPOSITORIO) private readonly configLancamentosRepo: ConfiguracoesLancamentosFolhaRepositorioPort,
    @Inject(FUNCIONARIOS_REPOSITORIO) private readonly funcionariosRepo: FuncionariosRepositorioPort,
    @Inject(RUBRICAS_FOLHA_REPOSITORIO) private readonly rubricasRepo: RubricasFolhaRepositorioPort,
    private readonly gerarTitulos: GerarTitulosFolhaService,
  ) {}

  async executar(folhaId: string, empresaId: string, executadoPor: string): Promise<FolhaPagamento> {
    const folha = await this.folhaRepo.buscarPorId(folhaId, empresaId);
    if (!folha) throw new NotFoundException('Folha não encontrada');

    if (folha.status === 'com_lancamento') {
      return folha;
    }

    const config = await this.configLancamentosRepo.buscarPorEmpresa(empresaId);
    if (!config) {
      await this.folhaRepo.marcarStatus(folhaId, 'sem_lancamento');
      return { ...folha, status: 'sem_lancamento' };
    }

    const funcionario = await this.funcionariosRepo.buscarPorId(folha.funcionarioId, empresaId);
    if (!funcionario) throw new NotFoundException('Funcionário não encontrado');

    const competencia = folha.competencia.slice(0, 7); // 'AAAA-MM-01' -> 'AAAA-MM'
    const inssPatronalTotal = Math.round((folha.inssPatronalValor + folha.ratValor + folha.terceirosValor) * 100) / 100;

    // Rubrica pode ter sido reconfigurada depois do cálculo -- re-busca as contas atuais na
    // hora de fechar, mesmo motivo de buscar `configuracoes_lancamentos_folha` fresca aqui e
    // não no cálculo.
    const itensFolha = await this.folhaRepo.listarItens(folhaId);
    const itensParaTitulo: ItemFolhaParaTitulo[] = [];
    for (const item of itensFolha) {
      if (item.tipo !== 'provento' && item.tipo !== 'desconto') continue;
      const rubrica = await this.rubricasRepo.buscarPorId(item.rubricaId, empresaId);
      if (rubrica?.contaDespesaId && rubrica?.contaPassivoId) {
        itensParaTitulo.push({ itemId: item.id, nomeRubrica: item.nomeRubrica, valor: item.valor, contaDespesaId: rubrica.contaDespesaId, contaPassivoId: rubrica.contaPassivoId });
      }
    }

    const { idsItens, ...idsFixos } = await this.gerarTitulos.executar({
      empresaId,
      competencia,
      config,
      nomeFuncionario: funcionario.nome,
      liquido: folha.liquido,
      inssEmpregadoValor: folha.inssEmpregadoValor,
      irrfValor: folha.irrfValor,
      fgtsValor: folha.fgtsValor,
      inssPatronalTotal,
      itens: itensParaTitulo,
      criadoPor: executadoPor,
    });

    await this.folhaRepo.gravarContasPagarIds(folhaId, idsFixos);
    for (const idItem of idsItens) {
      await this.folhaRepo.gravarContaPagarItem(idItem.itemId, idItem.contaPagarId);
    }
    await this.folhaRepo.marcarStatus(folhaId, 'com_lancamento');
    return { ...folha, ...idsFixos, status: 'com_lancamento' };
  }
}
