import { forwardRef, Module } from '@nestjs/common';
import { ContasAPagarModule } from '../contas-a-pagar/contas-a-pagar.module';
import { EmpresasModule } from '../empresas/empresas.module';
import { LancamentosContabeisModule } from '../lancamentos-contabeis/lancamentos-contabeis.module';
import { PlanoDeContasModule } from '../plano-de-contas/plano-de-contas.module';
import { PontoEletronicoModule } from '../ponto-eletronico/ponto-eletronico.module';
import { AnexarDocumentoFuncionarioUseCase } from './aplicacao/casos-de-uso/anexar-documento-funcionario.usecase';
import { AtualizarFuncionarioUseCase } from './aplicacao/casos-de-uso/atualizar-funcionario.usecase';
import { AtualizarRubricaFolhaUseCase } from './aplicacao/casos-de-uso/atualizar-rubrica-folha.usecase';
import { BuscarConfiguracaoFolhaUseCase } from './aplicacao/casos-de-uso/buscar-configuracao-folha.usecase';
import { BuscarConfiguracaoLancamentosFolhaUseCase } from './aplicacao/casos-de-uso/buscar-configuracao-lancamentos-folha.usecase';
import { CalcularFolhaMensalUseCase } from './aplicacao/casos-de-uso/calcular-folha-mensal.usecase';
import { CriarFuncionarioComAcessoUseCase } from './aplicacao/casos-de-uso/criar-funcionario-com-acesso.usecase';
import { CriarFuncionarioUseCase } from './aplicacao/casos-de-uso/criar-funcionario.usecase';
import { CriarRubricaFixaFuncionarioUseCase } from './aplicacao/casos-de-uso/criar-rubrica-fixa-funcionario.usecase';
import { CriarRubricaFolhaUseCase } from './aplicacao/casos-de-uso/criar-rubrica-folha.usecase';
import { CriarTabelaTributariaAdminUseCase } from './aplicacao/casos-de-uso/criar-tabela-tributaria-admin.usecase';
import { DesativarFuncionarioUseCase } from './aplicacao/casos-de-uso/desativar-funcionario.usecase';
import { DesativarRubricaFixaFuncionarioUseCase } from './aplicacao/casos-de-uso/desativar-rubrica-fixa-funcionario.usecase';
import { DesativarRubricaFolhaUseCase } from './aplicacao/casos-de-uso/desativar-rubrica-folha.usecase';
import { EncerrarVigenciaTabelaTributariaAdminUseCase } from './aplicacao/casos-de-uso/encerrar-vigencia-tabela-tributaria-admin.usecase';
import { FecharFolhaMensalUseCase } from './aplicacao/casos-de-uso/fechar-folha-mensal.usecase';
import { ListarDocumentosFuncionarioUseCase } from './aplicacao/casos-de-uso/listar-documentos-funcionario.usecase';
import { ListarFolhasMensalUseCase } from './aplicacao/casos-de-uso/listar-folhas-mensal.usecase';
import { ListarFuncionariosUseCase } from './aplicacao/casos-de-uso/listar-funcionarios.usecase';
import { ListarRubricasFixasFuncionarioUseCase } from './aplicacao/casos-de-uso/listar-rubricas-fixas-funcionario.usecase';
import { ListarRubricasFolhaUseCase } from './aplicacao/casos-de-uso/listar-rubricas-folha.usecase';
import { ListarTabelasTributariasAdminUseCase } from './aplicacao/casos-de-uso/listar-tabelas-tributarias-admin.usecase';
import { ObterDocumentoFuncionarioUseCase } from './aplicacao/casos-de-uso/obter-documento-funcionario.usecase';
import { RemoverDocumentoFuncionarioUseCase } from './aplicacao/casos-de-uso/remover-documento-funcionario.usecase';
import { SalvarConfiguracaoFolhaUseCase } from './aplicacao/casos-de-uso/salvar-configuracao-folha.usecase';
import { SalvarConfiguracaoLancamentosFolhaUseCase } from './aplicacao/casos-de-uso/salvar-configuracao-lancamentos-folha.usecase';
import { CONFIGURACOES_FOLHA_REPOSITORIO } from './aplicacao/portas/configuracoes-folha-repositorio.port';
import { CONFIGURACOES_LANCAMENTOS_FOLHA_REPOSITORIO } from './aplicacao/portas/configuracoes-lancamentos-folha-repositorio.port';
import { FOLHA_PAGAMENTO_REPOSITORIO } from './aplicacao/portas/folha-pagamento-repositorio.port';
import { FUNCIONARIO_DOCUMENTOS_REPOSITORIO } from './aplicacao/portas/funcionario-documentos-repositorio.port';
import { FUNCIONARIO_RUBRICAS_FIXAS_REPOSITORIO } from './aplicacao/portas/funcionario-rubricas-fixas-repositorio.port';
import { FUNCIONARIOS_REPOSITORIO } from './aplicacao/portas/funcionarios-repositorio.port';
import { RUBRICAS_FOLHA_REPOSITORIO } from './aplicacao/portas/rubricas-folha-repositorio.port';
import { TABELAS_TRIBUTARIAS_ADMIN_REPOSITORIO } from './aplicacao/portas/tabelas-tributarias-admin-repositorio.port';
import { TABELAS_TRIBUTARIAS_REPOSITORIO } from './aplicacao/portas/tabelas-tributarias-repositorio.port';
import { FolhaPagamentoController } from './apresentacao/folha-pagamento.controller';
import { TabelasTributariasAdminController } from './apresentacao/tabelas-tributarias-admin.controller';
import { GerarTitulosFolhaService } from './dominio/gerar-titulos-folha.service';
import { ConfiguracoesFolhaRepositorioSupabase } from './infraestrutura/configuracoes-folha.repositorio.supabase';
import { ConfiguracoesLancamentosFolhaRepositorioSupabase } from './infraestrutura/configuracoes-lancamentos-folha.repositorio.supabase';
import { FolhaPagamentoRepositorioSupabase } from './infraestrutura/folha-pagamento.repositorio.supabase';
import { FuncionarioDocumentosRepositorioSupabase } from './infraestrutura/funcionario-documentos.repositorio.supabase';
import { FuncionarioRubricasFixasRepositorioSupabase } from './infraestrutura/funcionario-rubricas-fixas.repositorio.supabase';
import { FuncionariosRepositorioSupabase } from './infraestrutura/funcionarios.repositorio.supabase';
import { RubricasFolhaRepositorioSupabase } from './infraestrutura/rubricas-folha.repositorio.supabase';
import { TabelasTributariasAdminRepositorioSupabase } from './infraestrutura/tabelas-tributarias-admin.repositorio.supabase';
import { TabelasTributariasRepositorioSupabase } from './infraestrutura/tabelas-tributarias.repositorio.supabase';

@Module({
  // ContasAPagarModule/LancamentosContabeisModule/PlanoDeContasModule -- mesmo motivo do
  // EsocialModule: GerarTitulosFolhaService reaproveita CriarContaPagarUseCase pra gerar os
  // títulos a pagar ao fechar a folha. PontoEletronicoModule -- ObterResumoMensalUseCase,
  // horas extras/faltas do mês.
  imports: [EmpresasModule, ContasAPagarModule, LancamentosContabeisModule, PlanoDeContasModule, forwardRef(() => PontoEletronicoModule)],
  controllers: [FolhaPagamentoController, TabelasTributariasAdminController],
  providers: [
    { provide: FUNCIONARIOS_REPOSITORIO, useClass: FuncionariosRepositorioSupabase },
    { provide: FOLHA_PAGAMENTO_REPOSITORIO, useClass: FolhaPagamentoRepositorioSupabase },
    { provide: CONFIGURACOES_FOLHA_REPOSITORIO, useClass: ConfiguracoesFolhaRepositorioSupabase },
    { provide: CONFIGURACOES_LANCAMENTOS_FOLHA_REPOSITORIO, useClass: ConfiguracoesLancamentosFolhaRepositorioSupabase },
    { provide: TABELAS_TRIBUTARIAS_REPOSITORIO, useClass: TabelasTributariasRepositorioSupabase },
    { provide: RUBRICAS_FOLHA_REPOSITORIO, useClass: RubricasFolhaRepositorioSupabase },
    { provide: FUNCIONARIO_RUBRICAS_FIXAS_REPOSITORIO, useClass: FuncionarioRubricasFixasRepositorioSupabase },
    { provide: FUNCIONARIO_DOCUMENTOS_REPOSITORIO, useClass: FuncionarioDocumentosRepositorioSupabase },
    { provide: TABELAS_TRIBUTARIAS_ADMIN_REPOSITORIO, useClass: TabelasTributariasAdminRepositorioSupabase },
    GerarTitulosFolhaService,
    CriarFuncionarioUseCase,
    CriarFuncionarioComAcessoUseCase,
    ListarFuncionariosUseCase,
    AtualizarFuncionarioUseCase,
    DesativarFuncionarioUseCase,
    BuscarConfiguracaoFolhaUseCase,
    SalvarConfiguracaoFolhaUseCase,
    BuscarConfiguracaoLancamentosFolhaUseCase,
    SalvarConfiguracaoLancamentosFolhaUseCase,
    CalcularFolhaMensalUseCase,
    FecharFolhaMensalUseCase,
    ListarFolhasMensalUseCase,
    CriarRubricaFolhaUseCase,
    ListarRubricasFolhaUseCase,
    AtualizarRubricaFolhaUseCase,
    DesativarRubricaFolhaUseCase,
    CriarRubricaFixaFuncionarioUseCase,
    ListarRubricasFixasFuncionarioUseCase,
    DesativarRubricaFixaFuncionarioUseCase,
    AnexarDocumentoFuncionarioUseCase,
    ListarDocumentosFuncionarioUseCase,
    ObterDocumentoFuncionarioUseCase,
    RemoverDocumentoFuncionarioUseCase,
    ListarTabelasTributariasAdminUseCase,
    CriarTabelaTributariaAdminUseCase,
    EncerrarVigenciaTabelaTributariaAdminUseCase,
  ],
  // FUNCIONARIOS_REPOSITORIO -- PontoEletronicoModule usa pra fallback de escala/carga
  // horária em ObterConfiguracaoFuncionarioUseCase (funcionarios é a fonte única).
  // CONFIGURACOES_LANCAMENTOS_FOLHA_REPOSITORIO -- módulo configuracao-lancamentos-padrao
  // (aplicar o mapeamento-padrão ao semear um plano de contas novo).
  // FOLHA_PAGAMENTO_REPOSITORIO -- PainelFolhaModule lê o status da competência atual pra
  // resumo do painel, mesmo padrão de PainelFiscalModule injetando DAS_REPOSITORIO direto.
  exports: [FUNCIONARIOS_REPOSITORIO, CONFIGURACOES_LANCAMENTOS_FOLHA_REPOSITORIO, FOLHA_PAGAMENTO_REPOSITORIO],
})
export class FolhaPagamentoModule {}
