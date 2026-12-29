-- Cadeia global de LLM (chave da Jota) + BYOK por empresa pros agentes-ia + preço por
-- token, pra cobrança de crédito metrificada pelo uso real (diferente de
-- custoDaOperacao, que é preço fixo por operação). Decisão do usuário (2026-12-28):
-- plataforma cobra crédito por token quando usa a própria chave (cadeia global);
-- empresa/contador que configurar a própria chave (BYOK) usa ela direto e nunca paga
-- crédito nenhum. Mesma mecânica de configuracoes_agente_llm (agente-comprovantes), mas
-- tabela própria aqui -- cada módulo dono da própria persistência, evita acoplar
-- agentes-ia no agente-comprovantes só pra reusar uma tabela.

create table agentes_ia_configuracoes_llm_globais (
  id uuid primary key default gen_random_uuid(),
  provedor_llm text not null check (provedor_llm in ('anthropic', 'openai', 'grok', 'gemini')),
  modelo text,
  -- Envelope AES-256-GCM (CofreCriptografiaService) -- nunca a chave em claro. Chave é da
  -- Jota -- custo fica com a plataforma, cobrado em crédito de quem usar.
  chave_api_cifrada text not null,
  ordem integer not null,
  ativo boolean not null default true,
  atualizado_por uuid not null references usuarios(id),
  atualizado_em timestamptz not null default now(),
  unique (ordem)
);

comment on table agentes_ia_configuracoes_llm_globais is 'Cadeia global de provedores de LLM (chave da plataforma) pra agente de agentes-ia sem BYOK ativo -- menor ordem tentado primeiro, próximo da cadeia em caso de falha (mesmo padrão de configuracoes_agente_llm).';

create index idx_agentes_ia_llm_globais_ordem on agentes_ia_configuracoes_llm_globais(ordem);

alter table agentes_ia_configuracoes_llm_globais enable row level security;
create policy agentes_ia_llm_globais_select on agentes_ia_configuracoes_llm_globais for select to authenticated using (true);
create policy agentes_ia_llm_globais_insert on agentes_ia_configuracoes_llm_globais for insert to authenticated with check (eh_super_admin());
create policy agentes_ia_llm_globais_update on agentes_ia_configuracoes_llm_globais for update to authenticated using (eh_super_admin()) with check (eh_super_admin());
create policy agentes_ia_llm_globais_delete on agentes_ia_configuracoes_llm_globais for delete to authenticated using (eh_super_admin());

create table agentes_ia_configuracoes_llm_empresa (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id),
  provedor_llm text not null check (provedor_llm in ('anthropic', 'openai', 'grok', 'gemini')),
  modelo text,
  chave_api_cifrada text not null,
  ordem integer not null,
  ativo boolean not null default true,
  atualizado_por uuid not null references usuarios(id),
  atualizado_em timestamptz not null default now(),
  unique (empresa_id, ordem)
);

comment on table agentes_ia_configuracoes_llm_empresa is 'BYOK por empresa pros agentes-ia (mesma mecânica de configuracoes_agente_llm) -- quando existe linha ativa, a execução usa a chave própria primeiro e NUNCA debita crédito da plataforma pra ela.';

create index idx_agentes_ia_llm_empresa_empresa on agentes_ia_configuracoes_llm_empresa(empresa_id, ordem);

alter table agentes_ia_configuracoes_llm_empresa enable row level security;
create policy agentes_ia_llm_empresa_select on agentes_ia_configuracoes_llm_empresa for select to authenticated using (pode_acessar_empresa(empresa_id));
create policy agentes_ia_llm_empresa_insert on agentes_ia_configuracoes_llm_empresa for insert to authenticated with check (pode_acessar_empresa(empresa_id));
create policy agentes_ia_llm_empresa_update on agentes_ia_configuracoes_llm_empresa for update to authenticated using (pode_acessar_empresa(empresa_id)) with check (pode_acessar_empresa(empresa_id));
create policy agentes_ia_llm_empresa_delete on agentes_ia_configuracoes_llm_empresa for delete to authenticated using (pode_acessar_empresa(empresa_id));

create table agentes_ia_precos_tokens (
  id uuid primary key default gen_random_uuid(),
  provedor_llm text not null check (provedor_llm in ('anthropic', 'openai', 'grok', 'gemini')),
  modelo text not null,
  -- Preço por 1.000 tokens pode ser fracionário (ex: 0,35 crédito) -- o valor final
  -- debitado numa execução é sempre arredondado PRA CIMA pro inteiro mais próximo
  -- (creditos_movimentos/debitar_creditos só aceita quantidade inteira) -- nunca subcobra.
  creditos_por_1k_tokens_entrada numeric(10, 4) not null check (creditos_por_1k_tokens_entrada >= 0),
  creditos_por_1k_tokens_saida numeric(10, 4) not null check (creditos_por_1k_tokens_saida >= 0),
  ativo boolean not null default true,
  atualizado_por uuid not null references usuarios(id),
  atualizado_em timestamptz not null default now(),
  unique (provedor_llm, modelo)
);

comment on table agentes_ia_precos_tokens is 'Preço em crédito por 1.000 tokens, por provedor+modelo da cadeia GLOBAL -- só vale quando a execução usa chave da plataforma (BYOK nunca passa por aqui). Configurável só por SUPER_ADMIN, mesmo nível de precos_servicos. Entrada SEM linha aqui pra um provedor/modelo da cadeia global bloqueia o uso dele (nunca debita "no escuro" sem preço confirmado).';

alter table agentes_ia_precos_tokens enable row level security;
create policy agentes_ia_precos_tokens_select on agentes_ia_precos_tokens for select to authenticated using (true);
create policy agentes_ia_precos_tokens_insert on agentes_ia_precos_tokens for insert to authenticated with check (eh_super_admin());
create policy agentes_ia_precos_tokens_update on agentes_ia_precos_tokens for update to authenticated using (eh_super_admin()) with check (eh_super_admin());
create policy agentes_ia_precos_tokens_delete on agentes_ia_precos_tokens for delete to authenticated using (eh_super_admin());

-- Rastro de billing por execução -- qual provedor/modelo respondeu de fato, tokens reais,
-- quanto foi debitado, se usou BYOK (nesse caso sempre 0 crédito).
alter table agente_execucoes
  add column provedor_llm_usado text,
  add column modelo_llm_usado text,
  add column tokens_entrada integer,
  add column tokens_saida integer,
  add column creditos_debitados integer not null default 0,
  add column usou_chave_propria boolean not null default false;

comment on column agente_execucoes.creditos_debitados is 'Crédito líquido debitado da carteira do contador por esta execução -- sempre 0 quando usou_chave_propria=true (BYOK nunca gera cobrança) ou quando a empresa é interna_plataforma (crédito ilimitado, mesma regra de DebitarCreditosUseCase).';
