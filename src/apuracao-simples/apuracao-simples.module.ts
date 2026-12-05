import { Module } from '@nestjs/common';
import { EmpresasModule } from '../empresas/empresas.module';
import { EsocialModule } from '../esocial/esocial.module';
import { LancamentosContabeisModule } from '../lancamentos-contabeis/lancamentos-contabeis.module';
import { NotasFiscaisModule } from '../notas-fiscais/notas-fiscais.module';
import { NotasServicoModule } from '../notas-servico/notas-servico.module';
import { PlanoDeContasModule } from '../plano-de-contas/plano-de-contas.module';
import { CalcularApuracaoSimplesUseCase } from './aplicacao/casos-de-uso/calcular-apuracao-simples.usecase';
import { CalcularFatorRUseCase } from './aplicacao/casos-de-uso/calcular-fator-r.usecase';
import { CalcularRbt12UseCase } from './aplicacao/casos-de-uso/calcular-rbt12.usecase';
import { ConsultarApuracaoRtcUseCase } from './aplicacao/casos-de-uso/consultar-apuracao-rtc.usecase';
import { ConsultarRtcRegimeRegularUseCase } from './aplicacao/casos-de-uso/consultar-rtc-regime-regular.usecase';
import { ConsultarRtcSimplesNacionalUseCase } from './aplicacao/casos-de-uso/consultar-rtc-simples-nacional.usecase';
import { DefinirReceitaMensalUseCase } from './aplicacao/casos-de-uso/definir-receita-mensal.usecase';
import { RECEITAS_MENSAIS_REPOSITORIO } from './aplicacao/portas/receitas-mensais-repositorio.port';
import { ApuracaoSimplesController } from './apresentacao/apuracao-simples.controller';
import { CalculadoraRtcRegimeRegularClient } from './infraestrutura/calculadora-rtc-regime-regular.client';
import { CalculadoraRtcSimplesNacionalClient } from './infraestrutura/calculadora-rtc-simples-nacional.client';
import { ReceitasMensaisRepositorioSupabase } from './infraestrutura/receitas-mensais.repositorio.supabase';

@Module({
  // PlanoDeContasModule/LancamentosContabeisModule -- CalcularFatorRUseCase precisa das
  // contas marcadas conta_folha_pagamento e do movimento delas nos 12 meses (fallback).
  // EsocialModule -- fonte principal da folha por mês (importacoes_esocial), ver Fase 3 do
  // plano PGDAS-D (2026-12-05).
  imports: [EmpresasModule, NotasFiscaisModule, NotasServicoModule, PlanoDeContasModule, LancamentosContabeisModule, EsocialModule],
  controllers: [ApuracaoSimplesController],
  providers: [
    { provide: RECEITAS_MENSAIS_REPOSITORIO, useClass: ReceitasMensaisRepositorioSupabase },
    CalcularRbt12UseCase,
    CalcularFatorRUseCase,
    CalcularApuracaoSimplesUseCase,
    DefinirReceitaMensalUseCase,
    CalculadoraRtcSimplesNacionalClient,
    ConsultarRtcSimplesNacionalUseCase,
    CalculadoraRtcRegimeRegularClient,
    ConsultarRtcRegimeRegularUseCase,
    ConsultarApuracaoRtcUseCase,
  ],
  // CalcularApuracaoSimplesUseCase/RECEITAS_MENSAIS_REPOSITORIO -- usados por
  // TransmitirDeclaracaoPgdasdUseCase (src/das) pra montar o payload da declaração real
  // a partir do mesmo cálculo oficial que já alimenta o painel. CalcularFatorRUseCase --
  // mesmo usecase, só pra FS12 (folhasSalario) por mês, chamado só na hora de transmitir
  // (não no `executar()` de toda vez que o painel é visto -- ver `obterFolhaPorMes`).
  exports: [CalcularApuracaoSimplesUseCase, RECEITAS_MENSAIS_REPOSITORIO, CalcularFatorRUseCase],
})
export class ApuracaoSimplesModule {}
