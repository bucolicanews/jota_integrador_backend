import { forwardRef, Module } from '@nestjs/common';
import { AssinaturasModule } from '../assinaturas/assinaturas.module';
import { ClientesModule } from '../clientes/clientes.module';
import { ContadoresModule } from '../contadores/contadores.module';
import { ContasAReceberModule } from '../contas-a-receber/contas-a-receber.module';
import { EmpresasModule } from '../empresas/empresas.module';
import { LancamentosContabeisModule } from '../lancamentos-contabeis/lancamentos-contabeis.module';
import { PlanoDeContasModule } from '../plano-de-contas/plano-de-contas.module';
import { PlanosModule } from '../planos/planos.module';
import { PlanosRevendaCreditosModule } from '../planos-revenda-creditos/planos-revenda-creditos.module';
import { TarefasModule } from '../tarefas/tarefas.module';
import { AssinarContratoPublicoUseCase } from './aplicacao/casos-de-uso/assinar-contrato-publico.usecase';
import { AtualizarBlocoContratoUseCase } from './aplicacao/casos-de-uso/atualizar-bloco-contrato.usecase';
import { AvisoInadimplenciaService } from './aplicacao/casos-de-uso/aviso-inadimplencia.service';
import { ContratosInadimplenciaCron } from './infraestrutura/contratos-inadimplencia.cron';
import { AtualizarContratoUseCase } from './aplicacao/casos-de-uso/atualizar-contrato.usecase';
import { AtualizarMarcaDaguaModeloUseCase } from './aplicacao/casos-de-uso/atualizar-marca-dagua-modelo.usecase';
import { AtualizarModeloContratoUseCase } from './aplicacao/casos-de-uso/atualizar-modelo-contrato.usecase';
import { BloquearContratoUseCase } from './aplicacao/casos-de-uso/bloquear-contrato.usecase';
import { CriarBlocoContratoUseCase } from './aplicacao/casos-de-uso/criar-bloco-contrato.usecase';
import { CriarContratoUseCase } from './aplicacao/casos-de-uso/criar-contrato.usecase';
import { CriarModeloContratoUseCase } from './aplicacao/casos-de-uso/criar-modelo-contrato.usecase';
import { DesbloquearContratoUseCase } from './aplicacao/casos-de-uso/desbloquear-contrato.usecase';
import { ExcluirBlocoContratoUseCase } from './aplicacao/casos-de-uso/excluir-bloco-contrato.usecase';
import { ExcluirContratoUseCase } from './aplicacao/casos-de-uso/excluir-contrato.usecase';
import { ExcluirModeloContratoUseCase } from './aplicacao/casos-de-uso/excluir-modelo-contrato.usecase';
import { ListarBlocosContratoUseCase } from './aplicacao/casos-de-uso/listar-blocos-contrato.usecase';
import { GerarLinkAssinaturaUseCase } from './aplicacao/casos-de-uso/gerar-link-assinatura.usecase';
import { ListarContratosUseCase } from './aplicacao/casos-de-uso/listar-contratos.usecase';
import { ListarModelosContratoUseCase } from './aplicacao/casos-de-uso/listar-modelos-contrato.usecase';
import { ObterCatalogoTagsUseCase } from './aplicacao/casos-de-uso/obter-catalogo-tags.usecase';
import { ObterValorPlanoAtivoService } from './aplicacao/casos-de-uso/obter-valor-plano-ativo.service';
import { ObterConfiguracaoContratosUseCase } from './aplicacao/casos-de-uso/obter-configuracao-contratos.usecase';
import { ObterContratoPublicoUseCase } from './aplicacao/casos-de-uso/obter-contrato-publico.usecase';
import { ObterContratoUseCase } from './aplicacao/casos-de-uso/obter-contrato.usecase';
import { ObterModeloContratoUseCase } from './aplicacao/casos-de-uso/obter-modelo-contrato.usecase';
import { ObterUrlSelfieUseCase } from './aplicacao/casos-de-uso/obter-url-selfie.usecase';
import { PreVisualizarContratoUseCase } from './aplicacao/casos-de-uso/pre-visualizar-contrato.usecase';
import { RegistrarAditivoUseCase } from './aplicacao/casos-de-uso/registrar-aditivo.usecase';
import { RelancarLancamentoContratoUseCase } from './aplicacao/casos-de-uso/relancar-lancamento-contrato.usecase';
import { SalvarConfiguracaoContratosUseCase } from './aplicacao/casos-de-uso/salvar-configuracao-contratos.usecase';
import { CONTRATOS_REPOSITORIO } from './aplicacao/portas/contratos-repositorio.port';
import { AssinaturaPublicaController } from './apresentacao/assinatura-publica.controller';
import { ContratosController } from './apresentacao/contratos.controller';
import { ContratosRepositorioSupabase } from './infraestrutura/contratos.repositorio.supabase';
import { StorageContratosService } from './infraestrutura/storage-contratos.service';
import { StorageMarcaDaguaService } from './infraestrutura/storage-marca-dagua.service';

@Module({
  imports: [
    EmpresasModule,
    ClientesModule,
    ContasAReceberModule,
    PlanoDeContasModule,
    LancamentosContabeisModule,
    PlanosModule,
    PlanosRevendaCreditosModule,
    TarefasModule,
    forwardRef(() => ContadoresModule),
    forwardRef(() => AssinaturasModule),
  ],
  controllers: [ContratosController, AssinaturaPublicaController],
  providers: [
    { provide: CONTRATOS_REPOSITORIO, useClass: ContratosRepositorioSupabase },
    StorageContratosService,
    StorageMarcaDaguaService,
    AvisoInadimplenciaService,
    ContratosInadimplenciaCron,
    CriarModeloContratoUseCase,
    ListarModelosContratoUseCase,
    ObterModeloContratoUseCase,
    AtualizarModeloContratoUseCase,
    AtualizarMarcaDaguaModeloUseCase,
    ExcluirModeloContratoUseCase,
    CriarBlocoContratoUseCase,
    ListarBlocosContratoUseCase,
    AtualizarBlocoContratoUseCase,
    ExcluirBlocoContratoUseCase,
    ObterCatalogoTagsUseCase,
    ObterValorPlanoAtivoService,
    ObterConfiguracaoContratosUseCase,
    SalvarConfiguracaoContratosUseCase,
    PreVisualizarContratoUseCase,
    CriarContratoUseCase,
    ListarContratosUseCase,
    ObterContratoUseCase,
    AtualizarContratoUseCase,
    ExcluirContratoUseCase,
    BloquearContratoUseCase,
    DesbloquearContratoUseCase,
    RegistrarAditivoUseCase,
    GerarLinkAssinaturaUseCase,
    ObterContratoPublicoUseCase,
    AssinarContratoPublicoUseCase,
    ObterUrlSelfieUseCase,
    RelancarLancamentoContratoUseCase,
  ],
  // CONTRATOS_REPOSITORIO exportado pra CriarContadorUseCase (ContadoresModule) seedar a
  // configuracao_contratos da empresa interna de todo contador novo. CriarContratoUseCase
  // exportado pra assinaturas/ (webhook de pagamento) gerar o registro contábil interno.
  exports: [CONTRATOS_REPOSITORIO, CriarContratoUseCase],
})
export class ContratosModule {}
