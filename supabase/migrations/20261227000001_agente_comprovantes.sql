-- Agente de Comprovantes via Telegram: empresa/contador manda foto/PDF de comprovante pro
-- bot único da plataforma, backend lê via LLM (provedor configurável por empresa) e propõe
-- um lançamento contábil + baixa, que só é efetivado após confirmação humana (nunca posta
-- sozinho -- erro de leitura da LLM não pode virar lançamento errado sem ninguém perceber).
--
-- Módulo padrão de licenciamento ('agente_comprovantes' em MODULOS_LICENCIAVEIS, src/
-- planos/dominio/plano.ts) -- admin libera por plano/contador/empresa, mesmo mecanismo de
-- 'fiscal_basico' etc. Empresa/contador só configura provedor LLM + vínculo Telegram depois
-- de liberado (@ExigirModulo('agente_comprovantes') no controller de configuração).

create table configuracoes_agente_comprovantes (
  empresa_id uuid primary key references empresas(id),
  provedor_llm text not null check (provedor_llm in ('anthropic', 'openai', 'grok', 'gemini')),
  -- Envelope AES-256-GCM (CofreCriptografiaService) -- nunca a chave em claro.
  chave_api_cifrada text not null,
  conta_caixa_banco_padrao_id uuid references plano_contas(id),
  ativo boolean not null default false,
  atualizado_por uuid not null references usuarios(id),
  atualizado_em timestamptz not null default now()
);

comment on table configuracoes_agente_comprovantes is 'Provedor de LLM + chave (cifrada) + conta caixa/banco padrão por empresa, pro Agente de Comprovantes. 1 linha por empresa.';
comment on column configuracoes_agente_comprovantes.chave_api_cifrada is 'Envelope opaco de CofreCriptografiaService.cifrar() -- nunca interpretar/logar em claro.';

alter table configuracoes_agente_comprovantes enable row level security;
create policy configuracoes_agente_comprovantes_select on configuracoes_agente_comprovantes for select to authenticated
  using (pode_acessar_empresa(empresa_id));
create policy configuracoes_agente_comprovantes_insert on configuracoes_agente_comprovantes for insert to authenticated
  with check (pode_acessar_empresa(empresa_id));
create policy configuracoes_agente_comprovantes_update on configuracoes_agente_comprovantes for update to authenticated
  using (pode_acessar_empresa(empresa_id)) with check (pode_acessar_empresa(empresa_id));
create policy configuracoes_agente_comprovantes_delete on configuracoes_agente_comprovantes for delete to authenticated using (false);

create table telegram_vinculos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id),
  chat_id bigint unique,
  -- Código de vinculação é de uso único e expira -- gerado na tela de configurações,
  -- consumido pelo webhook quando o usuário manda "/vincular <CODIGO>" no bot.
  codigo_vinculo text,
  codigo_expira_em timestamptz,
  vinculado_em timestamptz,
  criado_em timestamptz not null default now(),
  unique (empresa_id)
);

create unique index idx_telegram_vinculos_codigo on telegram_vinculos(codigo_vinculo) where codigo_vinculo is not null;

comment on table telegram_vinculos is 'Vínculo chat_id (Telegram) <-> empresa. Bot é único da plataforma (TELEGRAM_BOT_TOKEN) -- cada empresa vincula seu próprio chat via código de uso único, nunca bot por tenant.';

alter table telegram_vinculos enable row level security;
create policy telegram_vinculos_select on telegram_vinculos for select to authenticated
  using (pode_acessar_empresa(empresa_id));
create policy telegram_vinculos_insert on telegram_vinculos for insert to authenticated
  with check (pode_acessar_empresa(empresa_id));
create policy telegram_vinculos_update on telegram_vinculos for update to authenticated
  using (pode_acessar_empresa(empresa_id)) with check (pode_acessar_empresa(empresa_id));
create policy telegram_vinculos_delete on telegram_vinculos for delete to authenticated using (false);

create table mapeamentos_categoria_conta (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id),
  categoria text not null,
  conta_id uuid not null references plano_contas(id),
  palavras_chave text[] not null default '{}',
  criado_por uuid not null references usuarios(id),
  atualizado_em timestamptz not null default now(),
  unique (empresa_id, categoria)
);

create index idx_mapeamentos_categoria_conta_empresa on mapeamentos_categoria_conta(empresa_id);

comment on table mapeamentos_categoria_conta is 'Categoria sugerida pela LLM -> conta de despesa do plano de contas da empresa. Linha "despesas_a_classificar" sempre seedada (fallback sem match, mesmo padrão do NFS-e sem configuração).';

alter table mapeamentos_categoria_conta enable row level security;
create policy mapeamentos_categoria_conta_select on mapeamentos_categoria_conta for select to authenticated
  using (pode_acessar_empresa(empresa_id));
create policy mapeamentos_categoria_conta_insert on mapeamentos_categoria_conta for insert to authenticated
  with check (pode_acessar_empresa(empresa_id));
create policy mapeamentos_categoria_conta_update on mapeamentos_categoria_conta for update to authenticated
  using (pode_acessar_empresa(empresa_id)) with check (pode_acessar_empresa(empresa_id));
create policy mapeamentos_categoria_conta_delete on mapeamentos_categoria_conta for delete to authenticated
  using (pode_acessar_empresa(empresa_id));

create table comprovantes_recebidos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id),
  telegram_chat_id bigint not null,
  telegram_message_id bigint not null,
  arquivo_r2_key text not null,
  arquivo_mime text not null,
  status text not null check (status in ('recebido', 'processando', 'aguardando_confirmacao', 'confirmado', 'rejeitado', 'erro')),
  valor_extraido numeric(14, 2),
  data_extraida date,
  categoria_sugerida text,
  confianca_extracao numeric(4, 3),
  conta_debito_id uuid references plano_contas(id),
  conta_credito_id uuid references plano_contas(id),
  descricao_sugerida text,
  lancamento_id uuid references lancamentos_contabeis(id),
  erro_mensagem text,
  confirmado_por uuid references usuarios(id),
  confirmado_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index idx_comprovantes_recebidos_empresa_status on comprovantes_recebidos(empresa_id, status);

create trigger trg_comprovantes_recebidos_atualizado_em
  before update on comprovantes_recebidos
  for each row execute function set_atualizado_em();

comment on table comprovantes_recebidos is 'Fila de comprovantes recebidos via Telegram, status recebido->processando->aguardando_confirmacao->confirmado/rejeitado (ou erro). Arquivo cifrado no R2 (storage-comprovantes.service.ts), nunca em claro.';

-- Escrita só pelo backend via webhook (sem sessão Supabase humana -- TelegramSecretTokenGuard,
-- não SupabaseAuthGuard) usando client admin (service role, bypassa RLS), mesmo padrão de
-- agentes_notas_fiscais/configuracoes_lancamentos_notas_fiscais. Humano só lê e confirma/
-- rejeita (via usecase, que também usa o client admin pra fazer a transição de status).
alter table comprovantes_recebidos enable row level security;
create policy comprovantes_recebidos_select on comprovantes_recebidos for select to authenticated
  using (pode_acessar_empresa(empresa_id));
create policy comprovantes_recebidos_deny_write on comprovantes_recebidos for insert to authenticated with check (false);
create policy comprovantes_recebidos_deny_update on comprovantes_recebidos for update to authenticated using (false);
create policy comprovantes_recebidos_deny_delete on comprovantes_recebidos for delete to authenticated using (false);

-- Nova origem de lançamento -- comprovante avulso via Telegram, lançamento direto (não é
-- baixa de contas_a_pagar/receber agendada). Mesmo padrão incremental de drop+add já usado
-- em 20261110000001 (das), 20261115000002 (notas_fiscais), 20261116000003 (esocial),
-- 20261208000005 (folha).
alter table lancamentos_contabeis drop constraint lancamentos_contabeis_origem_check;
alter table lancamentos_contabeis add constraint lancamentos_contabeis_origem_check
  check (origem in ('manual', 'contas_a_pagar', 'contas_a_receber', 'contrato', 'conciliacao_bancaria', 'das', 'notas_fiscais', 'esocial', 'estorno', 'folha', 'comprovante_telegram'));

insert into permissoes (recurso, acao) values
  ('agente_comprovantes', 'visualizar'), ('agente_comprovantes', 'editar')
on conflict (recurso, acao) do nothing;

insert into papel_permissoes (papel_id, permissao_id)
select p.id, perm.id
from papeis p
cross join permissoes perm
where p.nome in ('OPERADOR_CONTADOR', 'OPERADOR_EMPRESA')
  and perm.recurso = 'agente_comprovantes'
on conflict do nothing;
