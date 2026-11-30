import { Module } from '@nestjs/common';
import { EmpresasModule } from '../empresas/empresas.module';
import { LancamentosContabeisModule } from '../lancamentos-contabeis/lancamentos-contabeis.module';
import { PlanoDeContasModule } from '../plano-de-contas/plano-de-contas.module';
import { RelatoriosModule } from '../relatorios/relatorios.module';
import { BuscarConfiguracaoEcdUseCase } from './aplicacao/casos-de-uso/buscar-configuracao-ecd.usecase';
import { GerarEcdUseCase } from './aplicacao/casos-de-uso/gerar-ecd.usecase';
import { SalvarConfiguracaoEcdUseCase } from './aplicacao/casos-de-uso/salvar-configuracao-ecd.usecase';
import { ECD_REPOSITORIO } from './aplicacao/portas/ecd-repositorio.port';
import { SpedContabilController } from './apresentacao/sped-contabil.controller';
import { EcdRepositorioSupabase } from './infraestrutura/ecd.repositorio.supabase';

// Módulo novo (2026-11-30, rodada 3 da fundação fiscal) -- gera o arquivo ECD (SPED
// Contábil) a partir do plano de contas + lançamentos já existentes. EmpresasModule pros
// dados cadastrais (razão social/CNPJ/município); PlanoDeContasModule pra hierarquia de
// contas (vira o agrupamento do Bloco J, não precisa de schema novo pra isso);
// LancamentosContabeisModule pro Bloco I (I200/I250, lançamento+partidas já resolvidas);
// RelatoriosModule pro saldo por conta analítica (obterSaldosPeriodo), mesma fonte do
// Balanço/DRE/Balancete já existentes.
@Module({
  imports: [EmpresasModule, PlanoDeContasModule, LancamentosContabeisModule, RelatoriosModule],
  controllers: [SpedContabilController],
  providers: [
    { provide: ECD_REPOSITORIO, useClass: EcdRepositorioSupabase },
    BuscarConfiguracaoEcdUseCase,
    SalvarConfiguracaoEcdUseCase,
    GerarEcdUseCase,
  ],
})
export class SpedContabilModule {}
