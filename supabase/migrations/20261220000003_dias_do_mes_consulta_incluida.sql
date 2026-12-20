-- dia_do_mes era um valor único mesmo quando quantidade_por_periodo > 1 -- "PGMEI 2x/mês,
-- dia 1" na prática só liberava a cota no dia 1 (2 usos possíveis só nesse dia), nunca em
-- dois dias reais do mês. Usuário pediu enforcement real: cada unidade de
-- quantidade_por_periodo precisa do próprio dia, sem repetir.
alter table plano_consultas_incluidas
  add column dias_do_mes integer[];

update plano_consultas_incluidas set dias_do_mes = array[dia_do_mes] where dia_do_mes is not null;

-- Backfill pra quem já tinha quantidade_por_periodo > 1 com só 1 dia (ex: PGMEI 2x/mês,
-- dia 1) -- completa com dias espaçados de 7 em 7 (capado em 28, nunca repete) até bater a
-- cardinalidade exigida. Admin revisa/ajusta os dias de verdade depois, na tela de planos.
do $$
declare
  linha record;
  novos_dias integer[];
  candidato integer;
begin
  for linha in
    select id, dias_do_mes, quantidade_por_periodo
    from plano_consultas_incluidas
    where periodo <> 'semanal' and cardinality(dias_do_mes) < quantidade_por_periodo
  loop
    novos_dias := linha.dias_do_mes;
    candidato := (select max(d) from unnest(novos_dias) d) + 7;
    while cardinality(novos_dias) < linha.quantidade_por_periodo loop
      if candidato > 28 then
        candidato := candidato - 28;
      end if;
      if not (candidato = any(novos_dias)) then
        novos_dias := array_append(novos_dias, candidato);
      end if;
      candidato := candidato + 7;
    end loop;
    update plano_consultas_incluidas set dias_do_mes = novos_dias where id = linha.id;
  end loop;
end $$;

alter table plano_consultas_incluidas drop constraint plano_consultas_incluidas_dia_obrigatorio;
alter table plano_consultas_incluidas drop column dia_do_mes;

alter table plano_consultas_incluidas
  add constraint plano_consultas_incluidas_dias_obrigatorio
    check (periodo = 'semanal' or dias_do_mes is not null);

alter table plano_consultas_incluidas
  add constraint plano_consultas_incluidas_dias_quantidade
    check (dias_do_mes is null or cardinality(dias_do_mes) = quantidade_por_periodo);

-- CHECK não aceita subquery direto (0A000) -- unnest/distinct precisam ficar dentro de
-- uma função (immutable, sem acesso a tabela) pra poder ser usada num CHECK.
create or replace function dias_do_mes_sao_validos(dias integer[]) returns boolean as $$
  select coalesce(
    cardinality(dias) = (select count(distinct d) from unnest(dias) d)
    and (select bool_and(d between 1 and 31) from unnest(dias) d),
    true -- dias null -- validade de "obrigatório" já é outro constraint
  );
$$ language sql immutable;

alter table plano_consultas_incluidas
  add constraint plano_consultas_incluidas_dias_sem_repeticao_e_intervalo
    check (dias_do_mes_sao_validos(dias_do_mes));

comment on column plano_consultas_incluidas.dias_do_mes is 'Um dia do mês (1-31, truncado pro último dia se o mês for mais curto) por unidade de quantidade_por_periodo, sem repetir -- null só quando periodo=semanal.';
