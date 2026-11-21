-- Fase 2 do módulo de emissão de NFS-e: numeração GAPLESS de RPS/DPS, multi-série por
-- empresa (decisão do usuário -- não série única). Documento fiscal não pode ter número
-- repetido nem furo criado por concorrência -- por isso RPC com lock de linha (FOR UPDATE),
-- mesmo padrão já usado em debitar_creditos (20260906000011_funcoes_creditos.sql).
-- `protocolos` (20260911000010) é explicitamente NÃO-gapless por design -- não serve de
-- referência aqui, só a mecânica de lock.

create table series_rps_dps (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id),
  serie text not null,
  proximo_numero integer not null default 1,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  check (proximo_numero > 0)
);

create unique index idx_series_rps_dps_empresa_serie on series_rps_dps(empresa_id, serie);

alter table series_rps_dps enable row level security;
create policy series_rps_dps_select on series_rps_dps for select to authenticated using (pode_acessar_empresa(empresa_id));
create policy series_rps_dps_insert on series_rps_dps for insert to authenticated with check (eh_plataforma());
create policy series_rps_dps_update on series_rps_dps for update to authenticated using (eh_plataforma()) with check (eh_plataforma());
create policy series_rps_dps_delete on series_rps_dps for delete to authenticated using (false); -- nunca hard delete, usar ativo=false

-- SECURITY DEFINER + FOR UPDATE: reserva e incrementa numa transação só. Retorna o número
-- A USAR nesta emissão (valor ANTES do incremento) -- nunca reutilizado mesmo se a emissão
-- falhar depois (gapless de propósito: um número "perdido" é aceitável, um duplicado não).
create or replace function obter_proximo_numero_rps(
  p_empresa_id uuid,
  p_serie text
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_numero_atual integer;
begin
  select proximo_numero into v_numero_atual
  from series_rps_dps
  where empresa_id = p_empresa_id and serie = p_serie and ativo = true
  for update;

  if v_numero_atual is null then
    raise exception 'Série % não encontrada ou inativa pra empresa %', p_serie, p_empresa_id;
  end if;

  update series_rps_dps set proximo_numero = v_numero_atual + 1
  where empresa_id = p_empresa_id and serie = p_serie;

  return v_numero_atual;
end;
$$;

comment on function obter_proximo_numero_rps(uuid, text) is 'Reserva gapless do próximo número de RPS/DPS (lock de linha, mesma mecânica de debitar_creditos). Chamar só dentro da saga de emissão (emitir-nfse.usecase.ts), nunca especulativamente.';
