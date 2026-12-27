-- Fase 4 do Agente de Comprovantes: deixa cadastrar VÁRIOS provedores de LLM por empresa,
-- numa ordem de fallback (mais barato/fraco primeiro) -- `configuracoes_agente_comprovantes`
-- (1 linha fixa por empresa) misturava config da empresa (conta padrão, liga/desliga) com
-- config de UM provedor só, o que não cabe mais 1:N. Divide em duas tabelas.

create table configuracoes_agente_empresa (
  empresa_id uuid primary key references empresas(id),
  conta_caixa_banco_padrao_id uuid references plano_contas(id),
  ativo boolean not null default false,
  atualizado_por uuid not null references usuarios(id),
  atualizado_em timestamptz not null default now()
);

comment on table configuracoes_agente_empresa is 'Config do Agente de Comprovantes no nível da empresa -- conta caixa/banco padrão + liga/desliga geral. Provedores de LLM ficam em configuracoes_agente_llm (1:N).';

insert into configuracoes_agente_empresa (empresa_id, conta_caixa_banco_padrao_id, ativo, atualizado_por, atualizado_em)
select empresa_id, conta_caixa_banco_padrao_id, ativo, atualizado_por, atualizado_em from configuracoes_agente_comprovantes;

alter table configuracoes_agente_empresa enable row level security;
create policy configuracoes_agente_empresa_select on configuracoes_agente_empresa for select to authenticated
  using (pode_acessar_empresa(empresa_id));
create policy configuracoes_agente_empresa_insert on configuracoes_agente_empresa for insert to authenticated
  with check (pode_acessar_empresa(empresa_id));
create policy configuracoes_agente_empresa_update on configuracoes_agente_empresa for update to authenticated
  using (pode_acessar_empresa(empresa_id)) with check (pode_acessar_empresa(empresa_id));
create policy configuracoes_agente_empresa_delete on configuracoes_agente_empresa for delete to authenticated using (false);

create table configuracoes_agente_llm (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id),
  provedor_llm text not null check (provedor_llm in ('anthropic', 'openai', 'grok', 'gemini')),
  -- null = adapter usa o modelo default hardcoded; preenchido = override explícito da empresa.
  modelo text,
  -- Envelope AES-256-GCM (CofreCriptografiaService) -- nunca a chave em claro.
  chave_api_cifrada text not null,
  -- Ordem de tentativa dentro da cadeia de fallback -- menor primeiro (ProcessarComprovanteUseCase
  -- escala pro próximo quando a confiança vier baixa ou o provedor falhar).
  ordem integer not null,
  ativo boolean not null default true,
  atualizado_por uuid not null references usuarios(id),
  atualizado_em timestamptz not null default now(),
  unique (empresa_id, ordem)
);

create index idx_configuracoes_agente_llm_empresa on configuracoes_agente_llm(empresa_id, ordem);

comment on table configuracoes_agente_llm is 'Um provedor de LLM configurado por empresa, com posição na cadeia de fallback (ordem). Várias linhas por empresa -- ao contrário de configuracoes_agente_empresa.';
comment on column configuracoes_agente_llm.chave_api_cifrada is 'Envelope opaco de CofreCriptografiaService.cifrar() -- nunca interpretar/logar em claro.';

insert into configuracoes_agente_llm (empresa_id, provedor_llm, chave_api_cifrada, ordem, ativo, atualizado_por, atualizado_em)
select empresa_id, provedor_llm, chave_api_cifrada, 1, true, atualizado_por, atualizado_em from configuracoes_agente_comprovantes;

alter table configuracoes_agente_llm enable row level security;
create policy configuracoes_agente_llm_select on configuracoes_agente_llm for select to authenticated
  using (pode_acessar_empresa(empresa_id));
create policy configuracoes_agente_llm_insert on configuracoes_agente_llm for insert to authenticated
  with check (pode_acessar_empresa(empresa_id));
create policy configuracoes_agente_llm_update on configuracoes_agente_llm for update to authenticated
  using (pode_acessar_empresa(empresa_id)) with check (pode_acessar_empresa(empresa_id));
-- Diferente de configuracoes_agente_empresa -- aqui é lista editável, dono pode remover um
-- provedor da cadeia.
create policy configuracoes_agente_llm_delete on configuracoes_agente_llm for delete to authenticated
  using (pode_acessar_empresa(empresa_id));

drop table configuracoes_agente_comprovantes;
