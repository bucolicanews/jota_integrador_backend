export interface ItemRubricaAplicado {
  rubricaId: string;
  nome: string;
  tipo: 'provento' | 'desconto';
  valor: number;
  incideInss: boolean;
  incideIrrf: boolean;
  incideFgts: boolean;
}

export interface ResultadoItensRubrica {
  proventosAdicional: number;
  descontosAdicional: number;
  baseInssAdicional: number;
  baseIrrfAdicional: number;
  baseFgtsAdicional: number;
}

/**
 * Dobra os itens avulsos (rubricas lançadas numa folha específica) nos totais/bases que
 * `CalcularFolhaMensalUseCase` soma com salário/horas-extra ANTES de rodar
 * `calcularInssEmpregado`/`calcularIrrf`/`calcularFgts`. Desconto nunca entra em base (migration
 * já força `incide*=false` pra tipo='desconto'), só em `descontosAdicional`.
 */
export function aplicarItensRubrica(itens: ItemRubricaAplicado[]): ResultadoItensRubrica {
  const arredondar = (valor: number) => Math.round(valor * 100) / 100;

  let proventosAdicional = 0;
  let descontosAdicional = 0;
  let baseInssAdicional = 0;
  let baseIrrfAdicional = 0;
  let baseFgtsAdicional = 0;

  for (const item of itens) {
    if (item.tipo === 'provento') {
      proventosAdicional += item.valor;
      if (item.incideInss) baseInssAdicional += item.valor;
      if (item.incideIrrf) baseIrrfAdicional += item.valor;
      if (item.incideFgts) baseFgtsAdicional += item.valor;
    } else {
      descontosAdicional += item.valor;
    }
  }

  return {
    proventosAdicional: arredondar(proventosAdicional),
    descontosAdicional: arredondar(descontosAdicional),
    baseInssAdicional: arredondar(baseInssAdicional),
    baseIrrfAdicional: arredondar(baseIrrfAdicional),
    baseFgtsAdicional: arredondar(baseFgtsAdicional),
  };
}
