-- Reverte 20261220000001 no mesmo dia -- "carteira do contador" não é um saldo à parte,
-- é o saldo da empresa interna do contador (creditos_saldo/creditos_movimentos,
-- empresa_id = empresa tipo='interna_contador'). A tabela nova era só ledger
-- administrativo sem uso real; dado gravado nela hoje era só teste da feature
-- (motivos "Brinde"/"teste1"/"Grstis"), seguro dropar.

drop function if exists creditar_creditos_contador(uuid, integer, text, text);
drop function if exists debitar_creditos_contador(uuid, integer, text, text);

drop policy if exists creditos_movimentos_contador_select on creditos_movimentos_contador;
drop policy if exists creditos_movimentos_contador_insert on creditos_movimentos_contador;
drop policy if exists creditos_movimentos_contador_delete on creditos_movimentos_contador;
drop table if exists creditos_movimentos_contador;

drop policy if exists creditos_saldo_contador_select on creditos_saldo_contador;
drop policy if exists creditos_saldo_contador_insert on creditos_saldo_contador;
drop policy if exists creditos_saldo_contador_update on creditos_saldo_contador;
drop policy if exists creditos_saldo_contador_delete on creditos_saldo_contador;
drop table if exists creditos_saldo_contador;
