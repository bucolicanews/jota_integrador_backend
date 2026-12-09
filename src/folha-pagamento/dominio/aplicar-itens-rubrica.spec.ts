import { aplicarItensRubrica, ItemRubricaAplicado } from './aplicar-itens-rubrica';

function item(parcial: Partial<ItemRubricaAplicado>): ItemRubricaAplicado {
  return {
    rubricaId: 'rubrica-1',
    nome: 'Bônus',
    tipo: 'provento',
    valor: 0,
    incideInss: false,
    incideIrrf: false,
    incideFgts: false,
    ...parcial,
  };
}

describe('aplicarItensRubrica', () => {
  it('soma provento que incide em tudo nos proventos e nas 3 bases', () => {
    const resultado = aplicarItensRubrica([item({ valor: 500, incideInss: true, incideIrrf: true, incideFgts: true })]);
    expect(resultado).toEqual({ proventosAdicional: 500, descontosAdicional: 0, baseInssAdicional: 500, baseIrrfAdicional: 500, baseFgtsAdicional: 500 });
  });

  it('soma provento que não incide em nada só nos proventos, nenhuma base', () => {
    const resultado = aplicarItensRubrica([item({ valor: 300, nome: 'Ajuda de custo' })]);
    expect(resultado).toEqual({ proventosAdicional: 300, descontosAdicional: 0, baseInssAdicional: 0, baseIrrfAdicional: 0, baseFgtsAdicional: 0 });
  });

  it('desconto nunca entra em base, mesmo marcado incide (migration já impede, mas a função não confia nisso pra provento negativo)', () => {
    const resultado = aplicarItensRubrica([item({ tipo: 'desconto', valor: 150, nome: 'Convênio' })]);
    expect(resultado).toEqual({ proventosAdicional: 0, descontosAdicional: 150, baseInssAdicional: 0, baseIrrfAdicional: 0, baseFgtsAdicional: 0 });
  });

  it('soma múltiplos itens mistos', () => {
    const resultado = aplicarItensRubrica([
      item({ valor: 500, incideInss: true, incideFgts: true }),
      item({ valor: 100, nome: 'Ajuda de custo' }),
      item({ tipo: 'desconto', valor: 50, nome: 'Vale' }),
    ]);
    expect(resultado).toEqual({ proventosAdicional: 600, descontosAdicional: 50, baseInssAdicional: 500, baseIrrfAdicional: 0, baseFgtsAdicional: 500 });
  });

  it('lista vazia devolve tudo zero', () => {
    expect(aplicarItensRubrica([])).toEqual({ proventosAdicional: 0, descontosAdicional: 0, baseInssAdicional: 0, baseIrrfAdicional: 0, baseFgtsAdicional: 0 });
  });
});
