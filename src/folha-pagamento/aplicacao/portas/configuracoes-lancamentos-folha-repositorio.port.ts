/** Mesmo molde de ConfiguracaoLancamentosEsocial (src/esocial), + par IRRF (ausente lá) + par INSS patronal -- ambos nullable, Simples Nacional não-Anexo-IV nunca configura. */
export interface ConfiguracaoLancamentosFolha {
  empresaId: string;
  contaDespesaSalarioId: string;
  contaPassivoSalarioAPagarId: string;
  contaDespesaInssId: string;
  contaPassivoInssId: string;
  contaDespesaIrrfId: string | null;
  contaPassivoIrrfId: string | null;
  contaDespesaFgtsId: string | null;
  contaPassivoFgtsId: string | null;
  contaDespesaInssPatronalId: string | null;
  contaPassivoInssPatronalId: string | null;
}

export interface DadosSalvarConfiguracaoLancamentosFolha extends ConfiguracaoLancamentosFolha {
  atualizadoPor: string;
}

export interface ConfiguracoesLancamentosFolhaRepositorioPort {
  buscarPorEmpresa(empresaId: string): Promise<ConfiguracaoLancamentosFolha | null>;
  salvar(dados: DadosSalvarConfiguracaoLancamentosFolha): Promise<void>;
}

export const CONFIGURACOES_LANCAMENTOS_FOLHA_REPOSITORIO = Symbol('CONFIGURACOES_LANCAMENTOS_FOLHA_REPOSITORIO');
