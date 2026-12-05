import { AnexoNaoSuportadoPgdasdError, resolverIdAtividadeComercioIndustria, resolverIdAtividadeServico } from './id-atividade-pgdasd';

describe('resolverIdAtividadeComercioIndustria', () => {
  it('1 pra Anexo I sem ICMS-ST', () => {
    expect(resolverIdAtividadeComercioIndustria('I', false)).toBe(1);
  });

  it('2 pra Anexo I com ICMS-ST/monofásico', () => {
    expect(resolverIdAtividadeComercioIndustria('I', true)).toBe(2);
  });

  it('lança pra anexo inválido (III nunca é comércio/indústria)', () => {
    expect(() => resolverIdAtividadeComercioIndustria('III', false)).toThrow(AnexoNaoSuportadoPgdasdError);
  });
});

describe('resolverIdAtividadeServico', () => {
  it('Anexo V sujeito a Fator R NÃO lança mais erro -- usa o mesmo código de Anexo III sujeito a Fator R', () => {
    const idAnexoV = resolverIdAtividadeServico('V', 'medicina_odontologia_saude', false, false);
    const idAnexoIII = resolverIdAtividadeServico('III', 'medicina_odontologia_saude', false, false);
    expect(idAnexoV).toBe(idAnexoIII);
    expect(idAnexoV).toBe(11); // próprio município, sem retenção
  });

  it('Anexo III sujeito a Fator R -- código 10/11/12 por município/retenção', () => {
    expect(resolverIdAtividadeServico('III', 'medicina_odontologia_saude', false, true)).toBe(10); // outro município
    expect(resolverIdAtividadeServico('III', 'medicina_odontologia_saude', false, false)).toBe(11); // próprio município
    expect(resolverIdAtividadeServico('III', 'medicina_odontologia_saude', true, false)).toBe(12); // com retenção
  });

  it('Anexo III não sujeito a Fator R (§5º-B) -- código 13/14/15', () => {
    expect(resolverIdAtividadeServico('III', 'creche_ensino', false, true)).toBe(13);
    expect(resolverIdAtividadeServico('III', 'creche_ensino', false, false)).toBe(14);
    expect(resolverIdAtividadeServico('III', 'creche_ensino', true, false)).toBe(15);
  });

  it('Anexo IV -- código 16/17/18', () => {
    expect(resolverIdAtividadeServico('IV', 'advocacia', false, true)).toBe(16);
    expect(resolverIdAtividadeServico('IV', 'advocacia', false, false)).toBe(17);
    expect(resolverIdAtividadeServico('IV', 'advocacia', true, false)).toBe(18);
  });

  it('construção civil usa tabela própria mesmo em Anexo III/IV', () => {
    expect(resolverIdAtividadeServico('III', 'construcao_obras', false, false)).toBe(20);
    expect(resolverIdAtividadeServico('IV', 'construcao_obras', false, false)).toBe(23);
  });

  it('lança pra anexo inválido (I nunca é serviço)', () => {
    expect(() => resolverIdAtividadeServico('I', 'advocacia', false, false)).toThrow(AnexoNaoSuportadoPgdasdError);
  });
});
