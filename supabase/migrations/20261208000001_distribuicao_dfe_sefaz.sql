-- Captura automática de NFe/NFCe de compra via NFeDistribuicaoDFe (Ambiente Nacional),
-- complementar ao agente local (agentes_notas_fiscais/20261114000003) -- não substitui.
-- Só funciona pra empresa com certificado A1 próprio ativo no cofre (Modo B) -- a SEFAZ
-- autentica pelo CNPJ raiz do certificado mTLS, não existe procuração tipo Role-Type do
-- SERPRO nesse serviço.

create table distribuicao_dfe_estado (
  empresa_id uuid primary key references empresas(id),
  ult_nsu bigint not null default 0,
  max_nsu bigint not null default 0,
  ultima_consulta_em timestamptz,
  bloqueado_ate timestamptz,
  criado_em timestamptz not null default now()
);

comment on table distribuicao_dfe_estado is 'Estado de polling por NSU do NFeDistribuicaoDFe, 1 linha por empresa. bloqueado_ate faz dupla função: trava de concorrência (seta now()+poucos minutos no início de uma sincronização, pra um 2º tick do cron não disparar em paralelo e cair em cStat 656) e janela real de espera exigida pela SEFAZ (now()+1h em cStat 137/138-esgotado/656).';

alter table distribuicao_dfe_estado enable row level security;
create policy distribuicao_dfe_estado_select on distribuicao_dfe_estado for select to authenticated using (pode_acessar_empresa(empresa_id));
create policy distribuicao_dfe_estado_insert on distribuicao_dfe_estado for insert to authenticated with check (eh_plataforma());
create policy distribuicao_dfe_estado_update on distribuicao_dfe_estado for update to authenticated using (eh_plataforma()) with check (eh_plataforma());
create policy distribuicao_dfe_estado_delete on distribuicao_dfe_estado for delete to authenticated using (false);

-- SECURITY DEFINER + FOR UPDATE: reserva a linha pra essa sincronização numa transação só.
-- Retorna null quando já tem sincronização em andamento OU ainda dentro da janela de espera
-- (137/656) -- o caller deve tratar null como "pular, nada a fazer agora", nunca como erro.
create or replace function reservar_sincronizacao_distribuicao_dfe(
  p_empresa_id uuid,
  p_margem_segundos integer
)
returns distribuicao_dfe_estado
language plpgsql
security definer
set search_path = public
as $$
declare
  v_linha distribuicao_dfe_estado;
begin
  insert into distribuicao_dfe_estado (empresa_id) values (p_empresa_id)
  on conflict (empresa_id) do nothing;

  select * into v_linha from distribuicao_dfe_estado
  where empresa_id = p_empresa_id for update;

  if v_linha.bloqueado_ate is not null and v_linha.bloqueado_ate > now() then
    return null;
  end if;

  update distribuicao_dfe_estado
  set bloqueado_ate = now() + (p_margem_segundos || ' seconds')::interval
  where empresa_id = p_empresa_id
  returning * into v_linha;

  return v_linha;
end;
$$;

comment on function reservar_sincronizacao_distribuicao_dfe(uuid, integer) is 'Lock otimista de sincronização por empresa -- mesma mecânica de lock de linha de obter_proximo_numero_rps (20261121000002), mas pra concorrência + janela de espera em vez de numeração gapless. Chamar só no início de SincronizarDistribuicaoDfeEmpresaUseCase.';

-- Eventos vinculados a NFe já conhecida ou ainda não (chave_acesso cobre o caso de evento
-- chegando antes do procNFe correspondente -- fica órfão até reconciliar, gap aceito nesta
-- fase). Append-only -- nunca editado/deletado depois de inserido.
create table notas_fiscais_eventos (
  id uuid primary key default gen_random_uuid(),
  nota_fiscal_id uuid references notas_fiscais(id),
  empresa_id uuid not null references empresas(id),
  chave_acesso text not null,
  tipo_evento text not null,
  numero_sequencial integer not null,
  protocolo text,
  xml_storage_ref text not null,
  criado_em timestamptz not null default now()
);

create index idx_nf_eventos_chave on notas_fiscais_eventos(empresa_id, chave_acesso);
create index idx_nf_eventos_nota on notas_fiscais_eventos(nota_fiscal_id);

comment on column notas_fiscais_eventos.tipo_evento is 'tpEvento SEFAZ cru: 210210 ciência, 110111 cancelamento, 110110 carta de correção, etc. Só 110111 reflete em notas_fiscais.cancelada_em -- os demais ficam só aqui pra rastro.';

alter table notas_fiscais_eventos enable row level security;
create policy notas_fiscais_eventos_select on notas_fiscais_eventos for select to authenticated using (pode_acessar_empresa(empresa_id));
create policy notas_fiscais_eventos_insert on notas_fiscais_eventos for insert to authenticated with check (eh_plataforma());
create policy notas_fiscais_eventos_update on notas_fiscais_eventos for update to authenticated using (false) with check (false);
create policy notas_fiscais_eventos_delete on notas_fiscais_eventos for delete to authenticated using (false);

alter table notas_fiscais add column cancelada_em timestamptz;
comment on column notas_fiscais.cancelada_em is 'Setada só pelo evento SEFAZ 110111 (cancelamento) via RegistrarEventoRecebidoUseCase -- nunca desfaz o lançamento contábil já criado por AprovarNotaFiscalUseCase, isso continua manual.';
