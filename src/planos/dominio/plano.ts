export type Periodicidade = 'mensal' | 'anual';

/**
 * Catálogo de módulos liberáveis -- antes vivia em pacotes-modulos/ (sistema de licença
 * eliminado em 2026-10-26, unificado em planos.modulos). Núcleo (lançamentos, plano de
 * contas, CP/CR, clientes, fornecedores, históricos) nunca entra aqui -- sempre liberado.
 */
export const MODULOS_LICENCIAVEIS = [
  'contratos',
  'documentos_societarios',
  'conciliacao_bancaria',
  'protocolos',
  'bancos',
  'relatorios',
  // "fiscal" continua existindo -- é o gate real de backend (@ExigirModulo('fiscal') em
  // certificados/procuracoes/serpro.controller.ts: pré-requisito de certificado/procuração
  // pra QUALQUER coisa fiscal, não dá pra fatiar). As 5 chaves abaixo são granulares, só
  // pro MenuLateral.tsx decidir QUAL item aparece (2026-12-18): MEI é basico+pgmei+
  // caixa_postal, Simples Nacional é pgdas+caixa_postal, Lucro Presumido é completo.
  // Plano precisa marcar 'fiscal' + as granulares que quiser -- marcar só a granular sem
  // 'fiscal' não libera nada no backend (certificado/procuração bloqueiam antes).
  'fiscal',
  'fiscal_basico', // CCMEI
  'fiscal_pgmei', // DAS do MEI (PGMEI)
  'fiscal_pgdas', // PGDAS-D (Simples Nacional)
  'fiscal_caixa_postal',
  'fiscal_completo', // DCTFWeb, DAS/Consultas/DEFIS (Simples Nacional), Declaração Anual/Parcelamento (MEI), Emissão de NFS-e
  // Só gate pra EMPRESARIO_DONO/OPERADOR_EMPRESA (visão empresa) no MenuLateral -- contador/
  // admin usam o mesmo item de menu pro PRÓPRIO time, nunca depende de módulo de empresa-
  // cliente nenhuma (ver MenuLateral.tsx, itens duplicados por papel).
  'ponto_eletronico',
  'usuarios',
  'clientes',
  'fornecedores',
  'historicos',
  'lancamentos',
  'contas_a_pagar',
  'contas_a_receber',
  'plano_contas',
  'tarefas',
  // Fiscal/Contábil/Contribuições juntos numa chave só (decisão 2026-12-01) -- SPED Fiscal
  // (EFD ICMS/IPI), SPED Contábil (ECD) e SPED Contribuições (EFD PIS/COFINS) sempre
  // liberados/revogados em conjunto, nunca granular por obrigação.
  'sped',
  // Agente de Comprovantes via Telegram (2026-12-27) -- leitura de comprovante por LLM,
  // propõe lançamento, exige confirmação humana antes de postar. Backend gate real é
  // @ExigirModulo('agente_comprovantes') em agente-comprovantes-configuracao.controller.ts.
  'agente_comprovantes',
] as const;

/** Regra de negócio pura -- mesmo que o CHECK do banco já garanta, revalidar aqui (Zero Trust, docs/SEGURANCA.md). */
export function validarDadosPlano(preco: number, gratuito: boolean, modulos: string[]): void {
  if (preco < 0) {
    throw new Error('preco não pode ser negativo');
  }
  if (!gratuito && preco <= 0) {
    throw new Error('Plano pago precisa de preço maior que zero -- marque "grátis" ou informe um preço válido');
  }
  if (modulos.length > 0 && !modulos.every((m) => (MODULOS_LICENCIAVEIS as readonly string[]).includes(m))) {
    throw new Error('Plano só pode anunciar módulos do catálogo de pacotes_modulos');
  }
}

/** Plano expirado não pode ser assinado de novo (assinatura já ativa não é cancelada automaticamente). */
export function planoExpirado(dataValidade: string | null): boolean {
  if (!dataValidade) return false;
  return dataValidade < new Date().toISOString().slice(0, 10);
}
