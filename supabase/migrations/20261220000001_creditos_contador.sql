-- Carteira de créditos do PRÓPRIO contador -- totalmente separada da carteira de cada
-- empresa dele (creditos_saldo/creditos_movimentos, chave empresa_id). Decisão explícita
-- de produto: dois saldos independentes, sem pool/distribuição entre eles. Ledger
-- administrativo só -- nenhum caso de uso debita daqui sozinho ainda, só ajuste manual
-- da plataforma (mesma regra de creditos/: contador nunca ajusta o próprio saldo).

create table creditos_saldo_contador (
  contador_id uuid primary key references contadores(id),
  saldo_atual integer not null default 0 check (saldo_atual >= 0),
  atualizado_em timestamptz not null default now()
);

comment on table creditos_saldo_contador is 'Cache mutável do saldo corrente do contador (carteira própria, separada das empresas da carteira dele). Fonte da verdade auditável é creditos_movimentos_contador.';

create trigger trg_set_atualizado_em before update on creditos_saldo_contador
  for each row execute function set_atualizado_em();

alter table creditos_saldo_contador enable row level security;

create policy creditos_saldo_contador_select on creditos_saldo_contador for select to authenticated
  using (eh_plataforma() or pode_acessar_contador(contador_id));
create policy creditos_saldo_contador_insert on creditos_saldo_contador for insert to authenticated with check (eh_plataforma());
create policy creditos_saldo_contador_update on creditos_saldo_contador for update to authenticated
  using (eh_plataforma()) with check (eh_plataforma());
create policy creditos_saldo_contador_delete on creditos_saldo_contador for delete to authenticated using (false);

create table creditos_movimentos_contador (
  id uuid primary key default gen_random_uuid(),
  contador_id uuid not null references contadores(id),
  tipo_operacao text not null,
  quantidade integer not null,
  saldo_antes integer not null,
  saldo_depois integer not null,
  motivo text,
  criado_em timestamptz not null default now()
);

comment on table creditos_movimentos_contador is 'Extrato auditável da carteira própria do contador. Espelha creditos_movimentos, só sem empresa_id (não existe aqui).';

create index idx_creditos_movimentos_contador_contador_id on creditos_movimentos_contador(contador_id);

alter table creditos_movimentos_contador enable row level security;

create policy creditos_movimentos_contador_select on creditos_movimentos_contador for select to authenticated
  using (eh_plataforma() or pode_acessar_contador(contador_id));
create policy creditos_movimentos_contador_insert on creditos_movimentos_contador for insert to authenticated with check (eh_plataforma());
create policy creditos_movimentos_contador_delete on creditos_movimentos_contador for delete to authenticated using (false);

create or replace function creditar_creditos_contador(
  p_contador_id uuid,
  p_quantidade integer,
  p_motivo text,
  p_tipo_operacao text default 'AJUSTE_MANUAL'
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_saldo_atual integer;
  v_saldo_novo integer;
begin
  if p_quantidade <= 0 then
    raise exception 'Quantidade a creditar deve ser positiva (recebido: %)', p_quantidade;
  end if;

  select saldo_atual into v_saldo_atual
  from creditos_saldo_contador
  where contador_id = p_contador_id
  for update;

  if v_saldo_atual is null then
    insert into creditos_saldo_contador (contador_id, saldo_atual) values (p_contador_id, 0);
    v_saldo_atual := 0;
  end if;

  v_saldo_novo := v_saldo_atual + p_quantidade;

  update creditos_saldo_contador set saldo_atual = v_saldo_novo, atualizado_em = now()
  where contador_id = p_contador_id;

  insert into creditos_movimentos_contador (contador_id, tipo_operacao, quantidade, saldo_antes, saldo_depois, motivo)
  values (p_contador_id, p_tipo_operacao, p_quantidade, v_saldo_atual, v_saldo_novo, p_motivo);

  return v_saldo_novo;
end;
$$;

create or replace function debitar_creditos_contador(
  p_contador_id uuid,
  p_quantidade integer,
  p_motivo text,
  p_tipo_operacao text default 'AJUSTE_MANUAL'
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_saldo_atual integer;
  v_saldo_novo integer;
begin
  if p_quantidade <= 0 then
    raise exception 'Quantidade a debitar deve ser positiva (recebido: %)', p_quantidade;
  end if;

  select saldo_atual into v_saldo_atual
  from creditos_saldo_contador
  where contador_id = p_contador_id
  for update;

  if v_saldo_atual is null then
    raise exception 'Contador % não possui registro de saldo de créditos', p_contador_id;
  end if;
  if v_saldo_atual < p_quantidade then
    raise exception 'Saldo insuficiente: disponível %, necessário %', v_saldo_atual, p_quantidade;
  end if;

  v_saldo_novo := v_saldo_atual - p_quantidade;

  update creditos_saldo_contador set saldo_atual = v_saldo_novo, atualizado_em = now()
  where contador_id = p_contador_id;

  insert into creditos_movimentos_contador (contador_id, tipo_operacao, quantidade, saldo_antes, saldo_depois, motivo)
  values (p_contador_id, p_tipo_operacao, -p_quantidade, v_saldo_atual, v_saldo_novo, p_motivo);

  return v_saldo_novo;
end;
$$;

comment on function creditar_creditos_contador(uuid, integer, text, text) is 'Crédito/ajuste atômico na carteira própria do contador -- cria o registro de saldo na primeira concessão.';
comment on function debitar_creditos_contador(uuid, integer, text, text) is 'Débito atômico na carteira própria do contador (lock + checagem de saldo + auditoria). Lança exceção se saldo insuficiente.';
