import { Module } from '@nestjs/common';
import { ContratosModule } from '../contratos/contratos.module';
import { DasModule } from '../das/das.module';
import { EmissaoNfseModule } from '../emissao-nfse/emissao-nfse.module';
import { EmpresasModule } from '../empresas/empresas.module';
import { EsocialModule } from '../esocial/esocial.module';
import { FolhaPagamentoModule } from '../folha-pagamento/folha-pagamento.module';
import { NotasFiscaisModule } from '../notas-fiscais/notas-fiscais.module';
import { PlanoDeContasModule } from '../plano-de-contas/plano-de-contas.module';
import { AplicarConfiguracaoLancamentosPadraoUseCase } from './aplicacao/casos-de-uso/aplicar-configuracao-lancamentos-padrao.usecase';
import { AplicarConfiguracaoLancamentosPadraoController } from './apresentacao/aplicar-configuracao-lancamentos-padrao.controller';

/**
 * Orquestrador cross-domain -- nenhum dos 6 módulos abaixo precisa de forwardRef aqui
 * porque nenhum deles importa este módulo de volta (sempre a direção inversa: este
 * módulo lê o repositório de cada um, nunca o contrário).
 */
@Module({
  imports: [EmpresasModule, PlanoDeContasModule, DasModule, NotasFiscaisModule, EmissaoNfseModule, FolhaPagamentoModule, EsocialModule, ContratosModule],
  controllers: [AplicarConfiguracaoLancamentosPadraoController],
  providers: [AplicarConfiguracaoLancamentosPadraoUseCase],
  exports: [AplicarConfiguracaoLancamentosPadraoUseCase],
})
export class ConfiguracaoLancamentosPadraoModule {}
