-- Fase 3 do módulo de emissão de NFS-e: preço configurável PELO SUPER_ADMIN, por serviço.
-- Diferente de CUSTO_POR_OPERACAO (src/creditos/dominio/credito.ts, catálogo fixo em código
-- pros serviços SERPRO existentes) -- aqui o valor é dado em runtime via API, decisão do
-- usuário: "o administrador configura o preço da nota emitida". 0 créditos = serviço grátis.
-- Moeda sempre CRÉDITO (unidade já usada em creditos_saldo/creditos_movimentos), nunca
-- R$/centavos direto -- o sistema não tem cobrança por operação em dinheiro, só em crédito.

create table precos_servicos (
  id uuid primary key default gen_random_uuid(),
  servico_codigo text not null unique,
  quantidade_creditos integer not null default 0,
  ativo boolean not null default true,
  atualizado_por uuid references usuarios(id),
  atualizado_em timestamptz not null default now(),
  check (quantidade_creditos >= 0)
);

comment on column precos_servicos.quantidade_creditos is '0 = serviço liberado sem custo (gate em DebitarCreditosUseCase/saga de emissão pula o débito quando este valor é 0).';

alter table precos_servicos enable row level security;
-- Sem coluna de tenant (config global da plataforma, não por empresa/contador) -- leitura
-- liberada pra qualquer autenticado (precisa pra exibir preço antes de confirmar emissão),
-- escrita só plataforma.
create policy precos_servicos_select on precos_servicos for select to authenticated using (true);
create policy precos_servicos_insert on precos_servicos for insert to authenticated with check (eh_plataforma());
create policy precos_servicos_update on precos_servicos for update to authenticated using (eh_plataforma()) with check (eh_plataforma());
create policy precos_servicos_delete on precos_servicos for delete to authenticated using (false);

insert into precos_servicos (servico_codigo, quantidade_creditos) values
  ('EMISSAO_NFSE', 0)
on conflict (servico_codigo) do nothing;
