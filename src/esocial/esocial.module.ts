import { Module } from '@nestjs/common';
import { ContasAPagarModule } from '../contas-a-pagar/contas-a-pagar.module';
import { EmpresasModule } from '../empresas/empresas.module';
import { LancamentosContabeisModule } from '../lancamentos-contabeis/lancamentos-contabeis.module';
import { PlanoDeContasModule } from '../plano-de-contas/plano-de-contas.module';
import { BuscarConfiguracaoLancamentosEsocialUseCase } from './aplicacao/casos-de-uso/buscar-configuracao-lancamentos-esocial.usecase';
import { EfetuarLancamentoImportacaoEsocialUseCase } from './aplicacao/casos-de-uso/efetuar-lancamento-importacao-esocial.usecase';
import { ExcluirImportacaoEsocialUseCase } from './aplicacao/casos-de-uso/excluir-importacao-esocial.usecase';
import { ImportarRemuneracaoEsocialUseCase } from './aplicacao/casos-de-uso/importar-remuneracao-esocial.usecase';
import { ListarImportacoesEsocialUseCase } from './aplicacao/casos-de-uso/listar-importacoes-esocial.usecase';
import { SalvarConfiguracaoLancamentosEsocialUseCase } from './aplicacao/casos-de-uso/salvar-configuracao-lancamentos-esocial.usecase';
import { GerarTitulosFolhaEsocialService } from './dominio/gerar-titulos-folha-esocial.service';
import { ESOCIAL_REPOSITORIO } from './aplicacao/portas/esocial-repositorio.port';
import { EsocialController } from './apresentacao/esocial.controller';
import { EsocialRepositorioSupabase } from './infraestrutura/esocial.repositorio.supabase';

@Module({
  // ContasAPagarModule -- ImportarRemuneracaoEsocialUseCase reaproveita CriarContaPagarUseCase
  // (conta+parcela+lançamento já prontos), mesmo padrão de AprovarNotaFiscalUseCase pra entrada
  // de nota fiscal; também expõe CONTAS_PAGAR_REPOSITORIO, usado por
  // ExcluirImportacaoEsocialUseCase pra cancelar os títulos ao desfazer uma importação.
  // LancamentosContabeisModule -- idem, pra estornar o lançamento desses títulos.
  // PlanoDeContasModule -- validação das contas na config de lançamentos.
  imports: [EmpresasModule, ContasAPagarModule, LancamentosContabeisModule, PlanoDeContasModule],
  controllers: [EsocialController],
  providers: [
    { provide: ESOCIAL_REPOSITORIO, useClass: EsocialRepositorioSupabase },
    GerarTitulosFolhaEsocialService,
    BuscarConfiguracaoLancamentosEsocialUseCase,
    SalvarConfiguracaoLancamentosEsocialUseCase,
    ImportarRemuneracaoEsocialUseCase,
    EfetuarLancamentoImportacaoEsocialUseCase,
    ExcluirImportacaoEsocialUseCase,
    ListarImportacoesEsocialUseCase,
  ],
  // ESOCIAL_REPOSITORIO -- usado por CalcularFatorRUseCase (apuracao-simples) pra obter a
  // folha de salários real importada (FS12/Fator R), em vez de só o saldo de conta flagada.
  exports: [ESOCIAL_REPOSITORIO],
})
export class EsocialModule {}
