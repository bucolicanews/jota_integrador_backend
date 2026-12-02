-- Histórico reaproveitável das 6 consultas avançadas de DAS/PGMEI/PAGTOWEB
-- (CONSULTIMADECREC14, GERARDASCODBARRA22, ATUBENEFICIO23, DIVIDAATIVA24,
-- COMPARRECADACAO72, CONTACONSDOCARRPG73) -- cada chamada bem-sucedida grava uma linha
-- aqui pra o usuário poder reabrir/baixar depois sem chamar o SERPRO de novo (nem gastar
-- crédito de novo). Diferente de consultas_serpro (log de auditoria sucesso/erro, sem o
-- resultado em si) -- esta tabela guarda o resultado JÁ PARSEADO, com PDFs como
-- storage_ref (nunca base64 na tabela, mesmo padrão de ccmei_documentos).
create table historico_consultas_servico (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id),
  id_servico text not null,
  resultado jsonb not null default '{}'::jsonb,
  criado_em timestamptz not null default now()
);

create index idx_historico_consultas_servico_empresa_servico on historico_consultas_servico(empresa_id, id_servico, criado_em desc);

comment on column historico_consultas_servico.resultado is 'Resultado já parseado do serviço -- campos de PDF ficam como "*Ref" (path no bucket historico-consultas-servico), resolvidos pra signed URL só na leitura (nunca persistido URL assinada, que expira em 300s).';

alter table historico_consultas_servico enable row level security;

create policy historico_consultas_servico_select on historico_consultas_servico for select to authenticated using (pode_acessar_empresa(empresa_id));
create policy historico_consultas_servico_insert on historico_consultas_servico for insert to authenticated with check (eh_plataforma());
create policy historico_consultas_servico_update on historico_consultas_servico for update to authenticated using (eh_plataforma()) with check (eh_plataforma());
create policy historico_consultas_servico_delete on historico_consultas_servico for delete to authenticated using (false);

-- Bucket privado -- upload/leitura só via backend (service_role), nunca direto do browser.
insert into storage.buckets (id, name, public)
values ('historico-consultas-servico', 'historico-consultas-servico', false)
on conflict (id) do nothing;
