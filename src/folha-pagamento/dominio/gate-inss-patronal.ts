export type RegimeTributarioFolha = 'simples_nacional' | 'mei' | 'lucro_presumido' | 'lucro_real' | 'lucro_arbitrado';

/** Bloqueio explícito de negócio -- nunca calcular com dado faltando/incerto, sempre travar e pedir confirmação humana. */
export class CalculoFolhaBloqueadoError extends Error {}

/**
 * Decide se a empresa deve pagar INSS patronal/RAT/terceiros sobre a folha.
 * - `simples_nacional`: isento (substituído pelo percentual do DAS) em TODOS os anexos,
 *   EXCETO Anexo IV -- esse paga por fora, igual Lucro Presumido/Real.
 * - `mei`: mecanismo de contribuição patronal do único empregado permitido tem regra
 *   própria (não é 20% padrão) -- precisa confirmação explícita antes de calcular,
 *   bloqueado nesta fase.
 * - `lucro_presumido`/`lucro_real`/`lucro_arbitrado`: sempre paga.
 */
export function devePagarInssPatronal(regime: RegimeTributarioFolha, anexoSimplesNacional: string | null): boolean {
  if (regime === 'mei') {
    throw new CalculoFolhaBloqueadoError(
      'MEI: mecanismo de contribuição patronal do único empregado permitido precisa de confirmação explícita antes de calcular -- não implementado nesta fase',
    );
  }
  if (regime === 'simples_nacional') {
    if (!anexoSimplesNacional) {
      throw new CalculoFolhaBloqueadoError('Informe o Anexo do Simples Nacional em configuracoes_folha_pagamento antes de fechar a folha');
    }
    return anexoSimplesNacional === 'IV';
  }
  return true;
}
