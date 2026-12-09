/** Valor das horas extras (`extra100Minutos` vem de `ObterResumoMensalUseCase`, ponto-eletronico) -- CLT usual é 50%, mas o ponto eletrônico não distingue 50%/100% (só tem `extra100`), por isso `percentualHoraExtra` é sempre informado pelo contador (`configuracoes_folha_pagamento`), nunca assumido como 50 ou 100. */
export function calcularValorHoraExtra(salarioBase: number, horasMensais: number, extra100Minutos: number, percentualHoraExtra: number): number {
  if (extra100Minutos <= 0 || horasMensais <= 0 || salarioBase <= 0) return 0;
  const valorHora = salarioBase / horasMensais;
  const horasExtras = extra100Minutos / 60;
  return Math.round(valorHora * horasExtras * (1 + percentualHoraExtra / 100) * 100) / 100;
}

/** Desconto por falta injustificada (mês de 30 dias, convenção comum em folha) -- DSR (perda de descanso semanal remunerado pela falta) NÃO calculado, simplificação explícita desta fase. */
export function calcularDescontoFaltas(salarioBase: number, faltasDias: number): number {
  if (faltasDias <= 0 || salarioBase <= 0) return 0;
  return Math.round((salarioBase / 30) * faltasDias * 100) / 100;
}
