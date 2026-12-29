export type StatusAgente = 'ativo' | 'inativo';

/** Catálogo de agentes de IA especializados por domínio (ex: Agente Contador -- IFRS/CPC/jurisprudência). Cadastrado só por SUPER_ADMIN, sem contadorId/empresaId -- é config da plataforma, não dado de tenant (docs/BANCO_DE_DADOS.md, mesmo nível de papeis/precos_servicos). */
export interface Agente {
  id: string;
  nome: string;
  slug: string;
  descricao: string;
  dominio: string;
  modeloLlm: string;
  systemPromptBase: string;
  status: StatusAgente;
  criadoPor: string;
  criadoEm: string;
  atualizadoEm: string;
}

const PADRAO_SLUG = /^[a-z0-9-]+$/;

/** Mesma validação é reaplicada no usecase de criação e de atualização -- nunca confiar só no DTO (que valida forma, não regra de negócio). */
export function validarDadosAgente(nome: string, slug: string, descricao: string, systemPromptBase: string): void {
  if (nome.trim().length < 3) throw new Error('Nome do agente precisa ter ao menos 3 caracteres');
  if (!PADRAO_SLUG.test(slug)) throw new Error('Slug só pode ter letras minúsculas, números e hífen');
  if (descricao.trim().length < 10) throw new Error('Descrição precisa explicar o papel do agente (mín. 10 caracteres)');
  if (systemPromptBase.trim().length < 20) throw new Error('System prompt base precisa descrever o papel/limites do agente (mín. 20 caracteres)');
}
