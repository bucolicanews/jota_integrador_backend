-- Módulo Licenças: tarefa recorrente com vencimento (mensal/semestral/anual/intervalo
-- livre). Reaproveita a mesma unificação de tarefas_tarefas/quadros_tarefas --
-- empresas.tipo já cobre plataforma/escritório-do-contador/empresa-cliente, então
-- licenca.empresa_id sozinho basta (sem coluna separada de contador/plataforma).
-- Cada ciclo processado pelo cron gera uma Tarefa de verdade no quadro/coluna
-- configurados -- licencas_geracoes/licencas_alertas_enviados existem só pra
-- idempotência (nunca duplicar tarefa/alerta no mesmo vencimento se o cron rodar 2x).

create table licencas (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id),
  nome text not null,
  descricao text,
  frequencia text not null check (frequencia in ('mensal', 'bimestral', 'trimestral', 'semestral', 'anual', 'personalizada')),
  intervalo_dias int, -- só obrigatório quando frequencia='personalizada' (checado na Application layer)
  proximo_vencimento date not null,
  dias_antecedencia_alerta int not null default 30,
  quadro_id uuid not null references quadros_tarefas(id),
  coluna_inicial_id uuid not null references colunas_tarefas(id),
  ativo boolean not null default true,
  criado_por uuid not null references usuarios(id),
  criado_em timestamptz not null default now()
);

create index idx_licencas_empresa on licencas(empresa_id);
create index idx_licencas_proximo_vencimento on licencas(proximo_vencimento) where ativo;

comment on table licencas is 'Licença = tarefa recorrente com vencimento. Cron diário (licencas-recorrencia.cron.ts) gera a Tarefa do ciclo + alerta quando entra na janela de antecedência, depois avança proximo_vencimento pela frequencia.';

create table licencas_geracoes (
  id uuid primary key default gen_random_uuid(),
  licenca_id uuid not null references licencas(id) on delete cascade,
  tarefa_id uuid not null references tarefas(id),
  vencimento_referente date not null,
  gerado_em timestamptz not null default now(),
  unique (licenca_id, vencimento_referente)
);

comment on table licencas_geracoes is 'Uma linha por ciclo processado -- unique(licenca_id, vencimento_referente) garante que o cron nunca gera 2 tarefas pro mesmo vencimento, mesmo se rodar 2x no mesmo dia.';

create table licencas_alertas_enviados (
  id uuid primary key default gen_random_uuid(),
  licenca_id uuid not null references licencas(id) on delete cascade,
  vencimento_referente date not null,
  enviado_em timestamptz not null default now(),
  unique (licenca_id, vencimento_referente)
);

comment on table licencas_alertas_enviados is 'Idempotência do alerta (in-app + email) -- mesmo padrão de licencas_geracoes, chave própria porque alerta e geração de tarefa podem divergir se um dos dois falhar e precisar reprocessar.';

alter table licencas enable row level security;
alter table licencas_geracoes enable row level security;
alter table licencas_alertas_enviados enable row level security;

create policy licencas_select on licencas for select to authenticated
  using (pode_acessar_empresa(empresa_id));

create policy licencas_insert on licencas for insert to authenticated
  with check (eh_plataforma() or auth_contador_id() = (select contador_id from empresas where id = empresa_id));

create policy licencas_update on licencas for update to authenticated
  using (eh_plataforma() or auth_contador_id() = (select contador_id from empresas where id = empresa_id))
  with check (eh_plataforma() or auth_contador_id() = (select contador_id from empresas where id = empresa_id));

create policy licencas_delete on licencas for delete to authenticated
  using (eh_plataforma() or auth_contador_id() = (select contador_id from empresas where id = empresa_id));

create policy licencas_geracoes_select on licencas_geracoes for select to authenticated
  using (exists (select 1 from licencas l where l.id = licenca_id and pode_acessar_empresa(l.empresa_id)));

create policy licencas_alertas_enviados_select on licencas_alertas_enviados for select to authenticated
  using (exists (select 1 from licencas l where l.id = licenca_id and pode_acessar_empresa(l.empresa_id)));

-- Nenhuma policy de insert pra licencas_geracoes/licencas_alertas_enviados -- escritas só
-- pelo cron (service_role, bypassa RLS), mesmo padrão de notificacoes acima.

insert into permissoes (recurso, acao) values
  ('licencas', 'visualizar'), ('licencas', 'criar'), ('licencas', 'editar'), ('licencas', 'excluir')
on conflict (recurso, acao) do nothing;

insert into papel_permissoes (papel_id, permissao_id)
select p.id, perm.id
from papeis p
cross join permissoes perm
where p.nome in ('OPERADOR_CONTADOR', 'OPERADOR_EMPRESA')
  and perm.recurso = 'licencas'
on conflict do nothing;

create or replace function empresa_modulos_liberados(p_empresa_id uuid)
returns text[]
language sql stable security definer set search_path = public
as $$
  select case
    when (select tipo from empresas where id = p_empresa_id) = 'interna_plataforma'
      then array[
        'contratos', 'documentos_societarios', 'conciliacao_bancaria', 'protocolos', 'bancos', 'relatorios', 'sped',
        'fiscal', 'fiscal_basico', 'fiscal_pgmei', 'fiscal_pgdas', 'fiscal_caixa_postal', 'fiscal_completo',
        'lancamentos', 'contas_a_pagar', 'contas_a_receber', 'plano_contas', 'historicos', 'clientes', 'fornecedores',
        'tarefas', 'usuarios', 'ponto_eletronico', 'licencas'
      ]
    when (select tipo from empresas where id = p_empresa_id) = 'interna_contador'
      then coalesce(
        (select c.modulos_liberados from contadores c join empresas e on e.contador_id = c.id where e.id = p_empresa_id),
        array[]::text[]
      )
    else (
      coalesce(
        (
          select p.modulos
          from assinaturas a
          join planos p on p.id = a.plano_id
          where a.empresa_id = p_empresa_id and a.status = 'ativa'
          limit 1
        ),
        array[]::text[]
      )
      ||
      coalesce((select e.modulos_liberados from empresas e where e.id = p_empresa_id), array[]::text[])
    )
  end
$$;
