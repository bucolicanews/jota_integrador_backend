-- Cláusulas de texto reutilizáveis pra composição de modelo de contrato -- mesmo conceito
-- e mesma tabela (estrutura) de blocos_societarios (20260912000001), só que pro módulo de
-- Contratos: sem vínculo financeiro, sem FK de ninguém apontando pra aqui (delete real
-- permitido), é só apoio de composição do modelo (usuário insere o bloco no editor).

create table blocos_contrato (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id),
  titulo text not null,
  conteudo text not null,
  tipo_bloco text,
  criado_em timestamptz not null default now()
);

create index idx_blocos_contrato_empresa on blocos_contrato(empresa_id);

comment on table blocos_contrato is 'Cláusulas reutilizáveis pra composição de modelos de contrato -- inseridas no editor (texto/HTML), nunca referenciadas por FK a partir daqui.';

alter table blocos_contrato enable row level security;

create policy blocos_contrato_select on blocos_contrato for select to authenticated using (pode_acessar_empresa(empresa_id));
create policy blocos_contrato_insert on blocos_contrato for insert to authenticated
  with check (eh_plataforma() or auth_contador_id() = (select contador_id from empresas where id = empresa_id));
create policy blocos_contrato_update on blocos_contrato for update to authenticated
  using (eh_plataforma() or auth_contador_id() = (select contador_id from empresas where id = empresa_id))
  with check (eh_plataforma() or auth_contador_id() = (select contador_id from empresas where id = empresa_id));
create policy blocos_contrato_delete on blocos_contrato for delete to authenticated
  using (eh_plataforma() or auth_contador_id() = (select contador_id from empresas where id = empresa_id));
