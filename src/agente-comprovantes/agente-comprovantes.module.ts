import { Module } from '@nestjs/common';
import { EmpresasModule } from '../empresas/empresas.module';
import { LancamentosContabeisModule } from '../lancamentos-contabeis/lancamentos-contabeis.module';
import { PlanoDeContasModule } from '../plano-de-contas/plano-de-contas.module';
import { GerarLancamentoComprovanteService } from './dominio/gerar-lancamento-comprovante.service';
import { AtualizarConfiguracaoLlmUseCase } from './aplicacao/casos-de-uso/atualizar-configuracao-llm.usecase';
import { ConfirmarLancamentoPropostoUseCase } from './aplicacao/casos-de-uso/confirmar-lancamento-proposto.usecase';
import { CriarConfiguracaoLlmUseCase } from './aplicacao/casos-de-uso/criar-configuracao-llm.usecase';
import { GerarCodigoVinculoTelegramUseCase } from './aplicacao/casos-de-uso/gerar-codigo-vinculo-telegram.usecase';
import { ListarComprovantesUseCase } from './aplicacao/casos-de-uso/listar-comprovantes.usecase';
import { ListarConfiguracoesLlmUseCase } from './aplicacao/casos-de-uso/listar-configuracoes-llm.usecase';
import { ListarMapeamentosCategoriaUseCase } from './aplicacao/casos-de-uso/listar-mapeamentos-categoria.usecase';
import { ObterConfiguracaoAgenteEmpresaUseCase } from './aplicacao/casos-de-uso/obter-configuracao-agente-empresa.usecase';
import { ProcessarComprovanteUseCase } from './aplicacao/casos-de-uso/processar-comprovante.usecase';
import { ProcessarMensagemTelegramUseCase } from './aplicacao/casos-de-uso/processar-mensagem-telegram.usecase';
import { ReclassificarComprovanteUseCase } from './aplicacao/casos-de-uso/reclassificar-comprovante.usecase';
import { RejeitarLancamentoPropostoUseCase } from './aplicacao/casos-de-uso/rejeitar-lancamento-proposto.usecase';
import { RemoverConfiguracaoLlmUseCase } from './aplicacao/casos-de-uso/remover-configuracao-llm.usecase';
import { RemoverMapeamentoCategoriaUseCase } from './aplicacao/casos-de-uso/remover-mapeamento-categoria.usecase';
import { ReordenarConfiguracoesLlmUseCase } from './aplicacao/casos-de-uso/reordenar-configuracoes-llm.usecase';
import { SalvarConfiguracaoAgenteEmpresaUseCase } from './aplicacao/casos-de-uso/salvar-configuracao-agente-empresa.usecase';
import { SalvarMapeamentoCategoriaUseCase } from './aplicacao/casos-de-uso/salvar-mapeamento-categoria.usecase';
import { COMPROVANTES_REPOSITORIO } from './aplicacao/portas/comprovantes-repositorio.port';
import { CONFIGURACAO_AGENTE_EMPRESA_REPOSITORIO } from './aplicacao/portas/configuracao-agente-empresa-repositorio.port';
import { CONFIGURACOES_LLM_REPOSITORIO } from './aplicacao/portas/configuracoes-llm-repositorio.port';
import { LLM_PROVIDER_FACTORY } from './aplicacao/portas/llm-provider.port';
import { MAPEAMENTOS_CATEGORIA_CONTA_REPOSITORIO } from './aplicacao/portas/mapeamentos-categoria-conta-repositorio.port';
import { TELEGRAM_VINCULOS_REPOSITORIO } from './aplicacao/portas/telegram-vinculos-repositorio.port';
import { ListarModelosLlmService } from '../common/llm/listar-modelos-llm.service';
import { AgenteComprovantesConfiguracaoController } from './apresentacao/agente-comprovantes-configuracao.controller';
import { AgenteComprovantesRevisaoController } from './apresentacao/agente-comprovantes-revisao.controller';
import { TelegramWebhookController } from './apresentacao/telegram-webhook.controller';
import { TelegramSecretTokenGuard } from './infraestrutura/auth/telegram-secret-token.guard';
import { ComprovantesRepositorioSupabase } from './infraestrutura/comprovantes.repositorio.supabase';
import { ConfiguracaoAgenteEmpresaRepositorioSupabase } from './infraestrutura/configuracao-agente-empresa.repositorio.supabase';
import { ConfiguracoesLlmRepositorioSupabase } from './infraestrutura/configuracoes-llm.repositorio.supabase';
import { LlmProviderFactory } from './infraestrutura/llm/llm-provider.factory';
import { MapeamentosCategoriaContaRepositorioSupabase } from './infraestrutura/mapeamentos-categoria-conta.repositorio.supabase';
import { StorageComprovantesService } from './infraestrutura/storage-comprovantes.service';
import { TelegramBotClient } from './infraestrutura/telegram-bot.client';
import { TelegramVinculosRepositorioSupabase } from './infraestrutura/telegram-vinculos.repositorio.supabase';

@Module({
  imports: [EmpresasModule, LancamentosContabeisModule, PlanoDeContasModule],
  controllers: [AgenteComprovantesConfiguracaoController, AgenteComprovantesRevisaoController, TelegramWebhookController],
  providers: [
    { provide: CONFIGURACAO_AGENTE_EMPRESA_REPOSITORIO, useClass: ConfiguracaoAgenteEmpresaRepositorioSupabase },
    { provide: CONFIGURACOES_LLM_REPOSITORIO, useClass: ConfiguracoesLlmRepositorioSupabase },
    { provide: TELEGRAM_VINCULOS_REPOSITORIO, useClass: TelegramVinculosRepositorioSupabase },
    { provide: MAPEAMENTOS_CATEGORIA_CONTA_REPOSITORIO, useClass: MapeamentosCategoriaContaRepositorioSupabase },
    { provide: COMPROVANTES_REPOSITORIO, useClass: ComprovantesRepositorioSupabase },
    { provide: LLM_PROVIDER_FACTORY, useClass: LlmProviderFactory },
    StorageComprovantesService,
    TelegramBotClient,
    TelegramSecretTokenGuard,
    GerarLancamentoComprovanteService,
    ObterConfiguracaoAgenteEmpresaUseCase,
    SalvarConfiguracaoAgenteEmpresaUseCase,
    ListarConfiguracoesLlmUseCase,
    CriarConfiguracaoLlmUseCase,
    AtualizarConfiguracaoLlmUseCase,
    RemoverConfiguracaoLlmUseCase,
    ReordenarConfiguracoesLlmUseCase,
    GerarCodigoVinculoTelegramUseCase,
    ListarMapeamentosCategoriaUseCase,
    SalvarMapeamentoCategoriaUseCase,
    RemoverMapeamentoCategoriaUseCase,
    ProcessarComprovanteUseCase,
    ConfirmarLancamentoPropostoUseCase,
    RejeitarLancamentoPropostoUseCase,
    ReclassificarComprovanteUseCase,
    ListarComprovantesUseCase,
    ProcessarMensagemTelegramUseCase,
    ListarModelosLlmService,
  ],
})
export class AgenteComprovantesModule {}
