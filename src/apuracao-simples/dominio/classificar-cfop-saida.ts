/**
 * CFOP de saída usado só como CAMADA DE VALIDAÇÃO CRUZADA do CST/CSOSN
 * (`categorizar-tributacao-item.ts`), nunca como critério que decide o payload -- decisão
 * do usuário (2026-12-05): CFOP pode estar errado por cadastro malfeito tanto quanto CST,
 * trocar uma fonte não-confirmada por outra não resolveria nada, só move o risco.
 *
 * Faixas abaixo (5401-5403/5405 dentro do estado, 6401-6403/6405 interestadual) são os
 * CFOP nacionais padrão de "venda sujeita a substituição tributária" -- confirmar contra
 * a tabela nacional de CFOP (Ajuste SINIEF) antes de tratar isso como mais que um alerta.
 *
 * Monofásico (ICMS-combustível, PIS/COFINS Lei 10.147/10.833) é determinado
 * majoritariamente por NCM, não por CFOP -- não há faixa de CFOP confiável pra isso, por
 * isso esta função só cobre substituição tributária. Não inventar faixa de monofásico sem
 * confirmar.
 */
const CFOP_ST_SAIDA = new Set(['5401', '5402', '5403', '5405', '6401', '6402', '6403', '6405']);

export function cfopIndicaIcmsSt(cfop: string): boolean {
  return CFOP_ST_SAIDA.has(cfop);
}

/**
 * true = CST/CSOSN e CFOP discordam sobre haver ICMS-ST nesse item (um diz que tem,
 * outro diz que não) -- gera alerta pro contador revisar antes de transmitir, nunca
 * decide a classificação por conta própria. Ruído esperado: muito emissor usa CFOP de
 * venda genérico (5101/5102/6101/6102) mesmo em item com CSOSN 500 (ST já recolhido antes),
 * em vez do CFOP específico de ST -- vai gerar divergência "falsa" nesses casos. Aceito
 * por ser só alerta, não bloqueio.
 */
export function temDivergenciaCfopCst(cfop: string, icmsJaRecolhidoPorCst: boolean): boolean {
  return cfopIndicaIcmsSt(cfop) !== icmsJaRecolhidoPorCst;
}
