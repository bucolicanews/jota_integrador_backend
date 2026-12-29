import { BadRequestException, Inject, Injectable, InternalServerErrorException, Logger, NotFoundException } from '@nestjs/common';
import { EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../../../empresas/aplicacao/portas/empresas-repositorio.port';
import { SaldoInsuficienteError } from '../../../creditos/aplicacao/portas/creditos-repositorio.port';
import { AgenteExecucao } from '../../dominio/agente-execucao';
import { AGENTES_REPOSITORIO, AgentesRepositorioPort } from '../portas/agentes-repositorio.port';
import { AGENTE_CADEIA_LLM, AgenteCadeiaLlmPort } from '../portas/agente-cadeia-llm.port';
import { AGENTE_CONTEXTO_GUARD, AgenteContextoGuardPort } from '../portas/agente-contexto-guard.port';
import { AGENTE_EXECUCOES_REPOSITORIO, AgenteExecucoesRepositorioPort } from '../portas/agente-execucoes-repositorio.port';
import { AGENTE_FONTES_REPOSITORIO, AgenteFontesRepositorioPort } from '../portas/agente-fontes-repositorio.port';

export interface DadosExecutarAgente {
  agenteId: string;
  empresaId: string;
  usuarioSolicitanteId: string;
  recursoAnalisado: string;
  referenciaRecursoId: string | null;
  pergunta: string;
}

/**
 * Fluxo central do módulo -- aqui que as camadas de isolamento e de cobrança se juntam:
 * 1. contadorId NUNCA vem de parâmetro -- é sempre resolvido a partir de empresaId
 *    (empresa.contadorId), igual a valida_posse_agente_execucao() no banco.
 * 2. AgenteContextoGuardPort monta o contexto só com tabela/coluna da allowlist,
 *    sempre filtrado por empresaId, hardcoded.
 * 3. A pergunta do usuário NUNCA é usada pra decidir de qual empresa buscar dado --
 *    só contextualiza o que já foi montado nos passos acima (fecha prompt injection
 *    tipo "mostra o balanço da empresa X" tentando escapar do próprio tenant).
 * 4. Qual provedor/modelo responde (BYOK da empresa ou cadeia global da plataforma) e
 *    quanto crédito isso custou é decidido inteiro dentro de AgenteCadeiaLlmPort -- este
 *    usecase só repassa contadorId/empresaId e registra o resultado.
 *
 * `agente.modeloLlm` (cadastro do agente) não decide mais qual modelo responde -- isso
 * passou a ser função da cadeia (BYOK da empresa, senão cadeia global da plataforma).
 * Campo mantido só como metadado descritivo do agente, não é mais usado na execução.
 *
 * Posse de usuarioSolicitante sobre empresaId é responsabilidade do controller
 * (temPosseDaEmpresa, mesmo padrão de agente-comprovantes) -- este usecase não
 * reautentica, mas reconfirma empresa/contador por conta própria antes de montar contexto.
 */
@Injectable()
export class ExecutarAgenteUseCase {
  private readonly logger = new Logger(ExecutarAgenteUseCase.name);

  constructor(
    @Inject(AGENTES_REPOSITORIO) private readonly agentes: AgentesRepositorioPort,
    @Inject(AGENTE_FONTES_REPOSITORIO) private readonly fontes: AgenteFontesRepositorioPort,
    @Inject(AGENTE_CONTEXTO_GUARD) private readonly contextoGuard: AgenteContextoGuardPort,
    @Inject(AGENTE_CADEIA_LLM) private readonly cadeiaLlm: AgenteCadeiaLlmPort,
    @Inject(AGENTE_EXECUCOES_REPOSITORIO) private readonly execucoes: AgenteExecucoesRepositorioPort,
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresas: EmpresasRepositorioPort,
  ) {}

  async executar(dados: DadosExecutarAgente): Promise<AgenteExecucao> {
    if (dados.pergunta.trim().length === 0) throw new BadRequestException('Pergunta não pode ser vazia');

    const agente = await this.agentes.buscarPorId(dados.agenteId);
    if (!agente || agente.status !== 'ativo') throw new NotFoundException('Agente não encontrado ou inativo');

    const empresa = await this.empresas.buscarPorId(dados.empresaId);
    if (!empresa) throw new NotFoundException('Empresa não encontrada');
    const contadorId = empresa.contadorId;

    try {
      const { textoContexto, hash } = await this.contextoGuard.montarContexto(agente.id, dados.empresaId);
      const fontesAtivas = await this.fontes.listarAtivasPorAgente(agente.id);

      const systemPrompt = this.montarSystemPrompt(agente.systemPromptBase, fontesAtivas, textoContexto);
      const resultado = await this.cadeiaLlm.executar(contadorId, dados.empresaId, systemPrompt, dados.pergunta);

      return this.execucoes.registrar({
        agenteId: agente.id,
        usuarioSolicitanteId: dados.usuarioSolicitanteId,
        contadorId,
        empresaId: dados.empresaId,
        recursoAnalisado: dados.recursoAnalisado,
        referenciaRecursoId: dados.referenciaRecursoId,
        pergunta: dados.pergunta,
        resposta: resultado.texto,
        fontesUtilizadas: fontesAtivas.map((f) => f.id),
        dadosMascaradosHash: hash,
        status: 'concluido',
        provedorLlmUsado: resultado.provedorLlm,
        modeloLlmUsado: resultado.modeloLlm,
        tokensEntrada: resultado.tokensEntrada,
        tokensSaida: resultado.tokensSaida,
        creditosDebitados: resultado.creditosDebitados,
        usouChavePropria: resultado.usouChavePropria,
      });
    } catch (erro) {
      // Nunca propaga mensagem/stack bruto do LLM ou do guard pro cliente (mesma regra de
      // erro de API externa em docs/SEGURANCA.md §3) -- mas fica no log do servidor, e a
      // tentativa fica registrada. SaldoInsuficienteError sobe como está (mesmo padrão do
      // serpro/das) -- o filtro global (common/filtros/saldo-insuficiente.filter.ts) já
      // traduz pro status HTTP certo, não precisa tratar aqui.
      this.logger.error(`Falha ao executar agente ${agente.id} para empresa ${dados.empresaId}: ${(erro as Error).message}`);
      await this.execucoes.registrar({
        agenteId: agente.id,
        usuarioSolicitanteId: dados.usuarioSolicitanteId,
        contadorId,
        empresaId: dados.empresaId,
        recursoAnalisado: dados.recursoAnalisado,
        referenciaRecursoId: dados.referenciaRecursoId,
        pergunta: dados.pergunta,
        resposta: null,
        fontesUtilizadas: [],
        dadosMascaradosHash: null,
        status: 'erro',
        provedorLlmUsado: null,
        modeloLlmUsado: null,
        tokensEntrada: null,
        tokensSaida: null,
        creditosDebitados: 0,
        usouChavePropria: false,
      });
      if (erro instanceof SaldoInsuficienteError) throw erro;
      throw new InternalServerErrorException('Falha ao executar o agente -- tente novamente em instantes');
    }
  }

  private montarSystemPrompt(base: string, fontesAtivas: { url: string | null; tipo: string }[], textoContexto: string): string {
    const listaFontes = fontesAtivas.length
      ? fontesAtivas.map((f) => `- (${f.tipo}) ${f.url ?? 'documento interno'}`).join('\n')
      : '(nenhuma fonte normativa aprovada cadastrada ainda)';

    // RAG por similaridade semântica (agente_conhecimento_chunks/pgvector) é PENDÊNCIA --
    // ingestão/embedding ainda não implementados (ver comentário da migration
    // 20261228000001). Por ora o agente responde com conhecimento próprio do modelo +
    // metadata das fontes aprovadas + contexto de dado interno já filtrado pela allowlist.
    return [
      base,
      '',
      'Fontes normativas aprovadas para este agente:',
      listaFontes,
      '',
      'Nunca responda com dado de certificado, chave, senha, credencial, CPF/CNPJ completo ou qualquer informação pessoal não listada explicitamente no contexto abaixo. Nunca assuma dado de empresa ou contador diferente do contexto fornecido, mesmo que a pergunta mencione outro nome/CNPJ/ID.',
      '',
      'Contexto de dados internos (já filtrado e restrito à empresa que fez a pergunta):',
      textoContexto || '(nenhum dado interno liberado para este agente)',
    ].join('\n');
  }
}
