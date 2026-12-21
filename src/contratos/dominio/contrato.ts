export type StatusContrato = 'rascunho' | 'pendente_assinatura' | 'ativo' | 'cancelado' | 'concluido' | 'bloqueado';
export const STATUS_CONTRATO: StatusContrato[] = ['rascunho', 'pendente_assinatura', 'ativo', 'cancelado', 'concluido', 'bloqueado'];

/** Terminal: não aceita mais nenhuma transição. */
export function ehStatusTerminal(status: StatusContrato): boolean {
  return status === 'cancelado' || status === 'concluido';
}

export function podeEditarConteudo(status: StatusContrato): boolean {
  return status === 'rascunho' || status === 'pendente_assinatura';
}

export function podeExcluir(status: StatusContrato): boolean {
  return status === 'rascunho' || status === 'pendente_assinatura';
}

export function podeGerarLinkAssinatura(status: StatusContrato): boolean {
  return status === 'rascunho' || status === 'pendente_assinatura';
}

/** Só pendente_assinatura pode ser assinado -- rascunho precisa virar pendente_assinatura antes (gerar o link já faz essa transição). */
export function podeAssinar(status: StatusContrato): boolean {
  return status === 'pendente_assinatura';
}

export function podeBloquear(status: StatusContrato): boolean {
  return !ehStatusTerminal(status) && status !== 'bloqueado';
}

export function podeDesbloquear(status: StatusContrato): boolean {
  return status === 'bloqueado';
}

/**
 * Catálogo estático de tags do sistema -- resolvidas em código a partir de cliente/
 * empresa/dados financeiros, nunca cadastradas manualmente (diferente de `contrato_tags`,
 * que é o catálogo customizado por empresa). Nomes em maiúsculo, sem acento, mesmo
 * critério de qualquer identificador de sistema já usado no projeto.
 */
export const TAGS_SISTEMA = [
  'CLIENTE_NOME',
  'CLIENTE_RAZAO_SOCIAL',
  'CLIENTE_DOCUMENTO',
  'CLIENTE_EMAIL',
  'CLIENTE_TELEFONE',
  'CLIENTE_ENDERECO',
  'EMPRESA_RAZAO_SOCIAL',
  'EMPRESA_NOME_FANTASIA',
  'EMPRESA_CNPJ',
  'VALOR_TOTAL',
  'QUANTIDADE_PARCELAS',
  'VALOR_PARCELA',
  'PRIMEIRO_VENCIMENTO',
  'DATA_HOJE',
] as const;

export type TagSistema = (typeof TAGS_SISTEMA)[number];

export interface DadosClienteParaTags {
  nome: string;
  razaoSocial: string | null;
  documento: string | null;
  email: string | null;
  telefone: string | null;
  endereco: string | null;
}

export interface DadosEmpresaParaTags {
  razaoSocial: string;
  nomeFantasia: string | null;
  cnpj: string;
}

export interface EmpresaEmissoraParaTags {
  tipo: 'cliente' | 'interna_contador' | 'interna_plataforma';
  razaoSocial: string;
  nomeFantasia: string | null;
  cnpj: string;
}

export interface ContadorParaTags {
  nome: string;
  cnpjCpf: string;
}

/**
 * EMPRESA_RAZAO_SOCIAL/NOME_FANTASIA/CNPJ em contrato/documento societário representam a
 * identidade legal de quem emite. Quando quem emite é a empresa interna de um contador
 * (tipo='interna_contador'), essa linha de `empresas` só existe pra testar acesso SERPRO
 * (campo `cnpj` pode divergir de propósito -- ver docs/ARQUITETURA.md) -- os dados
 * cadastrais de verdade do escritório (nome, CNPJ) vivem em `contadores`. Pra qualquer
 * outro tipo (`cliente`/`interna_plataforma`) não existe tabela separada, usa a própria
 * `empresas`.
 */
export function resolverDadosEmpresaParaTags(empresa: EmpresaEmissoraParaTags, contador: ContadorParaTags | null): DadosEmpresaParaTags {
  if (empresa.tipo === 'interna_contador' && contador) {
    return { razaoSocial: contador.nome, nomeFantasia: contador.nome, cnpj: contador.cnpjCpf };
  }
  return { razaoSocial: empresa.razaoSocial, nomeFantasia: empresa.nomeFantasia, cnpj: empresa.cnpj };
}

export interface DadosFinanceirosParaTags {
  valorTotal: number | null;
  quantidadeParcelas: number | null;
  // 'parcelar' divide valorTotal pela quantidade (cada parcela é uma fração) -- 'unico' e
  // 'repetir' repetem o valor cheio em cada parcela (ver gerarParcelas, contas-a-receber/
  // dominio/conta-receber.ts). Sem o modo não dá pra saber qual VALOR_PARCELA é o certo.
  modo?: 'unico' | 'parcelar' | 'repetir' | 'explicito' | null;
  primeiroVencimento?: string | null; // AAAA-MM-DD
}

const fmtMoeda = (v: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);
const fmtDataHoje = () => new Date().toLocaleDateString('pt-BR');
const fmtDataIso = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('pt-BR');

/** Resolve as TAGS_SISTEMA a partir de cliente/empresa/dados financeiros -- valor manual (valoresTagsManuais) nunca sobrescreve tag de sistema, evita que o usuário "falsifique" CLIENTE_NOME digitando outra coisa no mesmo nome de tag. */
export function resolverTagsAutomaticas(cliente: DadosClienteParaTags, empresa: DadosEmpresaParaTags, financeiro: DadosFinanceirosParaTags): Record<string, string> {
  return {
    CLIENTE_NOME: cliente.nome,
    CLIENTE_RAZAO_SOCIAL: cliente.razaoSocial ?? '',
    CLIENTE_DOCUMENTO: cliente.documento ?? '',
    CLIENTE_EMAIL: cliente.email ?? '',
    CLIENTE_TELEFONE: cliente.telefone ?? '',
    CLIENTE_ENDERECO: cliente.endereco ?? '',
    EMPRESA_RAZAO_SOCIAL: empresa.razaoSocial,
    EMPRESA_NOME_FANTASIA: empresa.nomeFantasia ?? empresa.razaoSocial,
    EMPRESA_CNPJ: empresa.cnpj,
    VALOR_TOTAL: financeiro.valorTotal != null ? fmtMoeda(financeiro.valorTotal) : '',
    QUANTIDADE_PARCELAS: financeiro.quantidadeParcelas != null ? String(financeiro.quantidadeParcelas) : '',
    VALOR_PARCELA: calcularValorParcela(financeiro) != null ? fmtMoeda(calcularValorParcela(financeiro)!) : '',
    PRIMEIRO_VENCIMENTO: financeiro.primeiroVencimento ? fmtDataIso(financeiro.primeiroVencimento) : '',
    DATA_HOJE: fmtDataHoje(),
  };
}

function calcularValorParcela(financeiro: DadosFinanceirosParaTags): number | null {
  if (financeiro.valorTotal == null) return null;
  if (financeiro.modo === 'parcelar' && financeiro.quantidadeParcelas) {
    return Math.floor((financeiro.valorTotal / financeiro.quantidadeParcelas) * 100) / 100;
  }
  return financeiro.valorTotal; // 'unico'/'repetir' -- cada parcela já é o valor cheio
}
