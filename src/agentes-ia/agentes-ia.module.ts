import { Module } from '@nestjs/common';
import { CreditosModule } from '../creditos/creditos.module';
import { EmpresasModule } from '../empresas/empresas.module';
import { AprovarFonteUseCase } from './aplicacao/casos-de-uso/aprovar-fonte.usecase';
import { AtualizarAgenteUseCase } from './aplicacao/casos-de-uso/atualizar-agente.usecase';
import { AtualizarLlmEmpresaUseCase } from './aplicacao/casos-de-uso/atualizar-llm-empresa.usecase';
import { AtualizarLlmGlobalUseCase } from './aplicacao/casos-de-uso/atualizar-llm-global.usecase';
import { CadastrarFonteUseCase } from './aplicacao/casos-de-uso/cadastrar-fonte.usecase';
import { ConfigurarContextoPermitidoUseCase } from './aplicacao/casos-de-uso/configurar-contexto-permitido.usecase';
import { CriarAgenteUseCase } from './aplicacao/casos-de-uso/criar-agente.usecase';
import { CriarLlmEmpresaUseCase } from './aplicacao/casos-de-uso/criar-llm-empresa.usecase';
import { CriarLlmGlobalUseCase } from './aplicacao/casos-de-uso/criar-llm-global.usecase';
import { DefinirPrecoTokenUseCase } from './aplicacao/casos-de-uso/definir-preco-token.usecase';
import { ExecutarAgenteUseCase } from './aplicacao/casos-de-uso/executar-agente.usecase';
import { ListarAgentesUseCase } from './aplicacao/casos-de-uso/listar-agentes.usecase';
import { ListarExecucoesUseCase } from './aplicacao/casos-de-uso/listar-execucoes.usecase';
import { ListarLlmEmpresaUseCase } from './aplicacao/casos-de-uso/listar-llm-empresa.usecase';
import { ListarLlmGlobalUseCase } from './aplicacao/casos-de-uso/listar-llm-global.usecase';
import { ListarPrecosTokenUseCase } from './aplicacao/casos-de-uso/listar-precos-token.usecase';
import { RemoverLlmEmpresaUseCase } from './aplicacao/casos-de-uso/remover-llm-empresa.usecase';
import { RemoverLlmGlobalUseCase } from './aplicacao/casos-de-uso/remover-llm-global.usecase';
import { RemoverPrecoTokenUseCase } from './aplicacao/casos-de-uso/remover-preco-token.usecase';
import { AGENTE_CADEIA_LLM } from './aplicacao/portas/agente-cadeia-llm.port';
import { AGENTE_CONTEXTO_GUARD } from './aplicacao/portas/agente-contexto-guard.port';
import { AGENTE_CONTEXTO_PERMITIDO_REPOSITORIO } from './aplicacao/portas/agente-contexto-permitido-repositorio.port';
import { AGENTE_EXECUCOES_REPOSITORIO } from './aplicacao/portas/agente-execucoes-repositorio.port';
import { AGENTE_FONTES_REPOSITORIO } from './aplicacao/portas/agente-fontes-repositorio.port';
import { AGENTE_IA_LLM_EMPRESA_REPOSITORIO } from './aplicacao/portas/agente-ia-llm-empresa-repositorio.port';
import { AGENTE_IA_LLM_GLOBAIS_REPOSITORIO } from './aplicacao/portas/agente-ia-llm-globais-repositorio.port';
import { AGENTE_IA_PRECOS_TOKENS_REPOSITORIO } from './aplicacao/portas/agente-ia-precos-tokens-repositorio.port';
import { AGENTE_LLM_PROVIDER_FACTORY } from './aplicacao/portas/agente-llm-provider-factory.port';
import { AGENTES_REPOSITORIO } from './aplicacao/portas/agentes-repositorio.port';
import { AgentesAdminController } from './apresentacao/agentes-admin.controller';
import { AgentesExecucaoController } from './apresentacao/agentes-execucao.controller';
import { ConfiguracaoLlmAgentesIaController } from './apresentacao/configuracao-llm-agentes-ia.controller';
import { LlmProprioEmpresaController } from './apresentacao/llm-proprio-empresa.controller';
import { AgenteCadeiaLlmService } from './infraestrutura/agente-cadeia-llm.service';
import { AgenteContextoGuardService } from './infraestrutura/agente-contexto-guard.service';
import { AgenteContextoPermitidoRepositorioSupabase } from './infraestrutura/agente-contexto-permitido.repositorio.supabase';
import { AgenteExecucoesRepositorioSupabase } from './infraestrutura/agente-execucoes.repositorio.supabase';
import { AgenteFontesRepositorioSupabase } from './infraestrutura/agente-fontes.repositorio.supabase';
import { AgenteIaLlmEmpresaRepositorioSupabase } from './infraestrutura/agente-ia-llm-empresa.repositorio.supabase';
import { AgenteIaLlmGlobaisRepositorioSupabase } from './infraestrutura/agente-ia-llm-globais.repositorio.supabase';
import { AgenteIaPrecosTokensRepositorioSupabase } from './infraestrutura/agente-ia-precos-tokens.repositorio.supabase';
import { AgenteLlmProviderFactory } from './infraestrutura/agente-llm-provider.factory';
import { AgentesRepositorioSupabase } from './infraestrutura/agentes.repositorio.supabase';
import { ListarModelosLlmService } from '../common/llm/listar-modelos-llm.service';

@Module({
  imports: [EmpresasModule, CreditosModule],
  controllers: [AgentesAdminController, AgentesExecucaoController, ConfiguracaoLlmAgentesIaController, LlmProprioEmpresaController],
  providers: [
    { provide: AGENTES_REPOSITORIO, useClass: AgentesRepositorioSupabase },
    { provide: AGENTE_FONTES_REPOSITORIO, useClass: AgenteFontesRepositorioSupabase },
    { provide: AGENTE_CONTEXTO_PERMITIDO_REPOSITORIO, useClass: AgenteContextoPermitidoRepositorioSupabase },
    { provide: AGENTE_EXECUCOES_REPOSITORIO, useClass: AgenteExecucoesRepositorioSupabase },
    { provide: AGENTE_CONTEXTO_GUARD, useClass: AgenteContextoGuardService },
    { provide: AGENTE_IA_LLM_GLOBAIS_REPOSITORIO, useClass: AgenteIaLlmGlobaisRepositorioSupabase },
    { provide: AGENTE_IA_LLM_EMPRESA_REPOSITORIO, useClass: AgenteIaLlmEmpresaRepositorioSupabase },
    { provide: AGENTE_IA_PRECOS_TOKENS_REPOSITORIO, useClass: AgenteIaPrecosTokensRepositorioSupabase },
    { provide: AGENTE_LLM_PROVIDER_FACTORY, useClass: AgenteLlmProviderFactory },
    { provide: AGENTE_CADEIA_LLM, useClass: AgenteCadeiaLlmService },
    CriarAgenteUseCase,
    ListarAgentesUseCase,
    AtualizarAgenteUseCase,
    CadastrarFonteUseCase,
    AprovarFonteUseCase,
    ConfigurarContextoPermitidoUseCase,
    ExecutarAgenteUseCase,
    ListarExecucoesUseCase,
    CriarLlmGlobalUseCase,
    AtualizarLlmGlobalUseCase,
    ListarLlmGlobalUseCase,
    RemoverLlmGlobalUseCase,
    CriarLlmEmpresaUseCase,
    AtualizarLlmEmpresaUseCase,
    ListarLlmEmpresaUseCase,
    RemoverLlmEmpresaUseCase,
    DefinirPrecoTokenUseCase,
    ListarPrecosTokenUseCase,
    RemoverPrecoTokenUseCase,
    ListarModelosLlmService,
  ],
})
export class AgentesIaModule {}
