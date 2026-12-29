-- Agentes de IA especializados por domínio (ex: Agente Contador -- IFRS/CPC/jurisprudência,
-- com base normativa atualizável). Admin (SUPER_ADMIN) cadastra o agente, suas fontes de
-- conhecimento e o que ele pode fazer no sistema; usuário autenticado (contador/empresa)
-- aciona o agente dentro do próprio escopo (docs/SEGURANCA.md §4/§5/§9).
--
-- Risco central deste módulo: o agente nunca pode (a) devolver dado classificado Crítico
-- (certificado, chave, credencial, segredo), (b) devolver dado pessoal fora do que o admin
-- explicitamente autorizou, (c) usar dado de contador/empresa que não seja o da sessão que
-- acionou -- mesmo se o texto da pergunta mencionar outro CNPJ/ID. As três camadas abaixo
-- (allowlist de coluna com blacklist rígida, RLS com a mesma cascata do resto do sistema,
-- contador_id/empresa_id nunca aceitos de payload) implementam isso no banco, não só por
-- disciplina do admin ou do código da Application layer.

create extension if not exists "vector";

-- ============================================================
-- 1. agentes -- catálogo da plataforma (nível global, igual papeis/precos_servicos)
-- ============================================================

create table agentes (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  slug text not null unique,
  descricao text not null,
  dominio text not null, -- ex: 'contabil', 'fiscal', 'societario'
  modelo_llm text not null,
  system_prompt_base text not null,
  status text not null default 'ativo' check (status in ('ativo', 'inativo')),
  criado_por uuid not null references usuarios(id),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

comment on table agentes is 'Catálogo de agentes de IA especializados, cadastrado só por SUPER_ADMIN. Sem contador_id/empresa_id -- é config da plataforma, não dado de tenant.';

create trigger trg_agentes_atualizado_em
  before update on agentes
  for each row execute function set_atualizado_em();

-- ============================================================
-- 2. agente_fontes -- base normativa monitorada (IFRS/CPC/legislação/jurisprudência)
-- ============================================================

create table agente_fontes (
  id uuid primary key default gen_random_uuid(),
  agente_id uuid not null references agentes(id),
  tipo text not null check (tipo in ('url_monitorada', 'documento', 'mcp', 'skill')),
  url text,
  conteudo_ref text, -- referência a storage (nunca o texto bruto grande na linha)
  hash_conteudo text,
  ultima_verificacao_em timestamptz,
  ultima_mudanca_detectada_em timestamptz,
  status text not null default 'pendente_revisao' check (status in ('ativo', 'pendente_revisao', 'inativo')),
  aprovado_por uuid references usuarios(id),
  aprovado_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

comment on table agente_fontes is 'Fonte de conhecimento do agente. Mudança detectada pelo monitor entra como pendente_revisao -- nunca vira ativa sozinha, sempre precisa aprovado_por/aprovado_em de um humano antes do agente passar a usá-la.';

create index idx_agente_fontes_agente_id on agente_fontes(agente_id);

create trigger trg_agente_fontes_atualizado_em
  before update on agente_fontes
  for each row execute function set_atualizado_em();

-- ============================================================
-- 3. agente_conhecimento_chunks -- RAG (pgvector)
-- ============================================================

-- Dimensão 1024 presume embedding Voyage AI (voyage-3, parceiro de embeddings da
-- Anthropic) -- PENDÊNCIA: confirmar modelo de embedding escolhido na implementação antes
-- de gerar o primeiro chunk real; mudar dimensão depois exige reprocessar tudo.
create table agente_conhecimento_chunks (
  id uuid primary key default gen_random_uuid(),
  agente_fonte_id uuid not null references agente_fontes(id),
  conteudo_texto text not null,
  embedding vector(1024) not null,
  metadata jsonb not null default '{}',
  criado_em timestamptz not null default now()
);

comment on table agente_conhecimento_chunks is 'Chunk de texto + embedding da base normativa. Plataforma-level (sem tenant) -- a base de IFRS/CPC/legislação é compartilhada entre todos os contadores/empresas.';

create index idx_agente_conhecimento_chunks_fonte on agente_conhecimento_chunks(agente_fonte_id);
create index idx_agente_conhecimento_chunks_embedding on agente_conhecimento_chunks using hnsw (embedding vector_cosine_ops);

-- ============================================================
-- 4. agente_permissoes -- o que o agente pode fazer no sistema (reusa permissoes/recurso:acao)
-- ============================================================

create table agente_permissoes (
  agente_id uuid not null references agentes(id),
  permissao_id uuid not null references permissoes(id),
  primary key (agente_id, permissao_id)
);

comment on table agente_permissoes is 'Ações que o agente pode executar (ex: lancamentos:visualizar, balanco:visualizar) -- mesmo vocabulário recurso:acao já usado em papel_permissoes, sem enum novo duplicado.';

-- ============================================================
-- 5. agente_contexto_permitido -- allowlist de dado (default-deny), núcleo da regra de sigilo
-- ============================================================

create table agente_contexto_permitido (
  id uuid primary key default gen_random_uuid(),
  agente_id uuid not null references agentes(id),
  tabela_permitida text not null,
  colunas_permitidas jsonb not null, -- array explícito, ex: '["valor", "data_competencia"]'
  criado_por uuid not null references usuarios(id),
  criado_em timestamptz not null default now(),
  unique (agente_id, tabela_permitida)
);

comment on table agente_contexto_permitido is 'Allowlist default-deny: AgenteContextoGuardService só lê tabela/coluna listada aqui ao montar contexto pro LLM. Tabela fora da lista nunca chega ao prompt, mesmo que o código da Application layer esqueça de filtrar.';

-- Defesa em profundidade: mesmo o SUPER_ADMIN cadastrando isso errado não consegue liberar
-- tabela classificada Crítico (docs/SEGURANCA.md §5) nem coluna que bate padrão de dado
-- sigiloso/pessoal -- bloqueio é no banco, não só convenção de quem preenche o cadastro.
create or replace function impedir_contexto_sensivel()
returns trigger
language plpgsql
as $$
declare
  v_coluna text;
begin
  if new.tabela_permitida in ('certificados', 'procuracoes', 'configuracoes_plataforma', 'webhook_eventos_processados', 'logs_auditoria') then
    raise exception 'Tabela "%" é classificada Crítico/auditoria -- nunca pode entrar em agente_contexto_permitido', new.tabela_permitida;
  end if;

  for v_coluna in select jsonb_array_elements_text(new.colunas_permitidas)
  loop
    if v_coluna ~* '(senha|chave|secret|token|certificado|cpf|cnpj|cartao|conta_bancaria|pix|stripe|arquivo_ref|^id_sistema$|consumer_key|consumer_secret)' then
      raise exception 'Coluna "%" bate padrão de dado sigiloso/pessoal -- nunca pode entrar em agente_contexto_permitido', v_coluna;
    end if;
  end loop;

  return new;
end;
$$;

create trigger trg_impedir_contexto_sensivel
  before insert or update on agente_contexto_permitido
  for each row execute function impedir_contexto_sensivel();

-- ============================================================
-- 6. agente_execucoes -- log de uso (cascata contador/empresa igual ao resto do sistema)
-- ============================================================

create table agente_execucoes (
  id uuid primary key default gen_random_uuid(),
  agente_id uuid not null references agentes(id),
  usuario_solicitante_id uuid not null references usuarios(id),
  contador_id uuid not null references contadores(id),
  empresa_id uuid not null references empresas(id),
  recurso_analisado text not null, -- ex: 'balanco', 'lancamentos'
  referencia_recurso_id uuid,
  pergunta text not null,
  resposta text,
  fontes_utilizadas jsonb not null default '[]', -- ids de agente_conhecimento_chunks citados
  dados_mascarados_hash text, -- hash do contexto interno enviado ao LLM, nunca o payload bruto
  status text not null default 'concluido' check (status in ('concluido', 'bloqueado_seguranca', 'erro')),
  criado_em timestamptz not null default now()
);

comment on table agente_execucoes is 'Toda interação com um agente. contador_id/empresa_id sempre derivados da sessão autenticada -- nunca aceitos de payload/pergunta (fecha o vetor "usuário pede dado de outra empresa por texto livre"). Imutável, mesmo padrão de logs_auditoria.';

create index idx_agente_execucoes_contador_id on agente_execucoes(contador_id);
create index idx_agente_execucoes_empresa_id on agente_execucoes(empresa_id);

-- contador_id precisa realmente ser o dono de empresa_id -- mesma checagem de posse já
-- feita em cobrancas_honorarios (docs/SEGURANCA.md §7), aplicada aqui a um recurso novo.
create or replace function valida_posse_agente_execucao()
returns trigger
language plpgsql
as $$
begin
  if new.contador_id <> (select contador_id from empresas where id = new.empresa_id) then
    raise exception 'empresa_id não pertence à carteira de contador_id informado';
  end if;
  return new;
end;
$$;

create trigger trg_valida_posse_agente_execucao
  before insert on agente_execucoes
  for each row execute function valida_posse_agente_execucao();

-- Imutável a nível de banco (não só RLS), mesmo padrão de logs_auditoria -- inclusive
-- contra uso acidental da service role.
create or replace function impedir_alteracao_agente_execucao()
returns trigger
language plpgsql
as $$
begin
  raise exception 'agente_execucoes é imutável -- UPDATE/DELETE não são permitidos, nem para service role';
end;
$$;

create trigger trg_impedir_update_agente_execucao
  before update on agente_execucoes
  for each row execute function impedir_alteracao_agente_execucao();

create trigger trg_impedir_delete_agente_execucao
  before delete on agente_execucoes
  for each row execute function impedir_alteracao_agente_execucao();

-- ============================================================
-- RLS
-- ============================================================

alter table agentes enable row level security;
alter table agente_fontes enable row level security;
alter table agente_conhecimento_chunks enable row level security;
alter table agente_permissoes enable row level security;
alter table agente_contexto_permitido enable row level security;
alter table agente_execucoes enable row level security;

-- agentes: catálogo, leitura geral, escrita só SUPER_ADMIN (mesmo padrão de papeis/permissoes)
create policy agentes_select on agentes for select to authenticated using (true);
create policy agentes_insert on agentes for insert to authenticated with check (eh_super_admin());
create policy agentes_update on agentes for update to authenticated using (eh_super_admin()) with check (eh_super_admin());
create policy agentes_delete on agentes for delete to authenticated using (false); -- nunca hard delete, usar status='inativo'

-- agente_fontes: leitura geral (transparência de qual norma o agente usa), aprovação só SUPER_ADMIN
create policy agente_fontes_select on agente_fontes for select to authenticated using (true);
create policy agente_fontes_insert on agente_fontes for insert to authenticated with check (eh_super_admin());
create policy agente_fontes_update on agente_fontes for update to authenticated using (eh_super_admin()) with check (eh_super_admin());
create policy agente_fontes_delete on agente_fontes for delete to authenticated using (false); -- nunca hard delete, usar status='inativo'

-- agente_conhecimento_chunks: escrita só via pipeline de ingestão (service role, bypassa
-- RLS) -- mesmo padrão de comprovantes_recebidos (humano nunca escreve direto).
create policy agente_conhecimento_chunks_select on agente_conhecimento_chunks for select to authenticated using (true);
create policy agente_conhecimento_chunks_deny_insert on agente_conhecimento_chunks for insert to authenticated with check (false);
create policy agente_conhecimento_chunks_deny_update on agente_conhecimento_chunks for update to authenticated using (false);
create policy agente_conhecimento_chunks_deny_delete on agente_conhecimento_chunks for delete to authenticated using (false);

-- agente_permissoes: mesmo padrão de papel_permissoes
create policy agente_permissoes_select on agente_permissoes for select to authenticated using (true);
create policy agente_permissoes_insert on agente_permissoes for insert to authenticated with check (eh_super_admin());
create policy agente_permissoes_delete on agente_permissoes for delete to authenticated using (eh_super_admin());

-- agente_contexto_permitido: leitura geral (auditável), escrita só SUPER_ADMIN -- e mesmo
-- SUPER_ADMIN passa pelo trigger impedir_contexto_sensivel acima.
create policy agente_contexto_permitido_select on agente_contexto_permitido for select to authenticated using (true);
create policy agente_contexto_permitido_insert on agente_contexto_permitido for insert to authenticated with check (eh_super_admin());
create policy agente_contexto_permitido_update on agente_contexto_permitido for update to authenticated using (eh_super_admin()) with check (eh_super_admin());
create policy agente_contexto_permitido_delete on agente_contexto_permitido for delete to authenticated using (eh_super_admin());

-- agente_execucoes: mesma cascata de posse do resto do sistema (docs/SEGURANCA.md §4) --
-- select por pode_acessar_empresa, insert só em nome do próprio usuário e só pra empresa
-- que ele mesmo acessa (nunca contador_id/empresa_id vindos do payload sem essa checagem).
create policy agente_execucoes_select on agente_execucoes for select to authenticated using (
  eh_plataforma() or pode_acessar_empresa(empresa_id)
);
create policy agente_execucoes_insert on agente_execucoes for insert to authenticated with check (
  usuario_solicitante_id = auth.uid()
  and pode_acessar_empresa(empresa_id)
  and pode_acessar_contador(contador_id)
);
-- UPDATE/DELETE bloqueados por trigger acima em qualquer circunstância -- nem precisa de
-- policy negativa aqui (mesmo padrão de logs_auditoria).

-- ============================================================
-- Seed de permissões -- quem pode ver/acionar agentes (mesmo padrão de agente_comprovantes)
-- ============================================================

insert into permissoes (recurso, acao) values
  ('agentes_ia', 'visualizar'), ('agentes_ia', 'editar')
on conflict (recurso, acao) do nothing;

insert into papel_permissoes (papel_id, permissao_id)
select p.id, perm.id
from papeis p
cross join permissoes perm
where p.nome in ('OPERADOR_CONTADOR', 'OPERADOR_EMPRESA')
  and perm.recurso = 'agentes_ia'
on conflict do nothing;
