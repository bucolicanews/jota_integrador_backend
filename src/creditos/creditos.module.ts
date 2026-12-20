import { Module } from '@nestjs/common';
import { EmpresasModule } from '../empresas/empresas.module';
import { CreditarCreditosUseCase } from './aplicacao/casos-de-uso/creditar-creditos.usecase';
import { DebitarCreditosManualUseCase } from './aplicacao/casos-de-uso/debitar-creditos-manual.usecase';
import { DebitarCreditosUseCase } from './aplicacao/casos-de-uso/debitar-creditos.usecase';
import { DefinirPrecoServicoUseCase } from './aplicacao/casos-de-uso/definir-preco-servico.usecase';
import { EstornarCreditosUseCase } from './aplicacao/casos-de-uso/estornar-creditos.usecase';
import { ListarMovimentosUseCase } from './aplicacao/casos-de-uso/listar-movimentos.usecase';
import { ObterPrecoServicoUseCase } from './aplicacao/casos-de-uso/obter-preco-servico.usecase';
import { ObterSaldoUseCase } from './aplicacao/casos-de-uso/obter-saldo.usecase';
import { CREDITOS_REPOSITORIO } from './aplicacao/portas/creditos-repositorio.port';
import { PRECOS_SERVICOS_REPOSITORIO } from './aplicacao/portas/precos-servicos-repositorio.port';
import { CreditosController } from './apresentacao/creditos.controller';
import { PrecosServicosController } from './apresentacao/precos-servicos.controller';
import { CreditosRepositorioSupabase } from './infraestrutura/creditos.repositorio.supabase';
import { PrecosServicosRepositorioSupabase } from './infraestrutura/precos-servicos.repositorio.supabase';

@Module({
  imports: [EmpresasModule],
  controllers: [CreditosController, PrecosServicosController],
  providers: [
    { provide: CREDITOS_REPOSITORIO, useClass: CreditosRepositorioSupabase },
    { provide: PRECOS_SERVICOS_REPOSITORIO, useClass: PrecosServicosRepositorioSupabase },
    ObterSaldoUseCase,
    ListarMovimentosUseCase,
    DebitarCreditosUseCase,
    DebitarCreditosManualUseCase,
    CreditarCreditosUseCase,
    EstornarCreditosUseCase,
    DefinirPrecoServicoUseCase,
    ObterPrecoServicoUseCase,
  ],
  // DebitarCreditosUseCase/EstornarCreditosUseCase são consumidos por outros módulos
  // (ex: serpro/, ao pagar por uma consulta real) -- exportar os casos de uso aqui
  // (não só o token do repositório) porque eles carregam a regra de custo por operação
  // (docs/creditos/dominio/credito.ts), não é só um CRUD que outro módulo reimplementaria.
  // CreditarCreditosUseCase também exportado -- assinaturas/ usa pra creditar
  // automaticamente na renovação (webhook Stripe), mesmo caso de uso do ajuste manual.
  // ObterPrecoServicoUseCase exportado -- emissao-nfse/ (Fase 7) consulta o preço configurável
  // antes de decidir se debita crédito pela emissão.
  // ObterSaldoUseCase/ListarMovimentosUseCase/DebitarCreditosManualUseCase também
  // exportados -- creditos-contador/ delega pra cá depois de resolver a empresa interna
  // do contador (tipo='interna_contador'), em vez de duplicar a lógica de saldo/extrato.
  exports: [
    CREDITOS_REPOSITORIO,
    ObterSaldoUseCase,
    ListarMovimentosUseCase,
    DebitarCreditosUseCase,
    DebitarCreditosManualUseCase,
    EstornarCreditosUseCase,
    CreditarCreditosUseCase,
    ObterPrecoServicoUseCase,
  ],
})
export class CreditosModule {}
