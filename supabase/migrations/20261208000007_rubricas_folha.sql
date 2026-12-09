-- Catálogo de rubricas customizáveis por empresa -- remunerações/descontos além do fixo
-- (salário/horas-extra/faltas/INSS/IRRF/FGTS/patronal, que já têm coluna própria em
-- folha_pagamento). Ex: bônus, comissão, insalubridade, desconto de convênio, adiantamento.
-- incide_ferias/incide_decimo_terceiro são só armazenados nesta fase -- nenhuma função de
-- cálculo de férias/13º existe ainda pra consumi-los (fora de escopo, ver plano aprovado),
-- é metadado pronto pra quando essa fase futura existir.

create table rubricas_folha (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id),
  nome text not null,
  tipo text not null check (tipo in ('provento', 'desconto')),
  incide_inss boolean not null default false,
  incide_irrf boolean not null default false,
  incide_fgts boolean not null default false,
  incide_ferias boolean not null default false,
  incide_decimo_terceiro boolean not null default false,
  -- Par despesa/passivo: ambos preenchidos = gera conta a pagar própria ao fechar a folha
  -- (débito despesa, crédito passivo, igual padrão de GerarTitulosFolhaService); ambos vazios
  -- = a rubrica só entra nos totais (bruto/líquido/bases), sem lançamento contábil próprio.
  conta_despesa_id uuid references plano_contas(id),
  conta_passivo_id uuid references plano_contas(id),
  ativo boolean not null default true,
  criado_por uuid not null references usuarios(id),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (empresa_id, nome),
  -- Incidência só faz sentido pra provento (desconto nunca "incide" em base de INSS/IRRF/FGTS/
  -- férias/13º, só reduz o líquido) -- força todas as flags falsas quando tipo='desconto'.
  check (tipo = 'provento' or (not incide_inss and not incide_irrf and not incide_fgts and not incide_ferias and not incide_decimo_terceiro)),
  check ((conta_despesa_id is null) = (conta_passivo_id is null))
);

alter table rubricas_folha enable row level security;

create policy rubricas_folha_select on rubricas_folha for select to authenticated using (pode_acessar_empresa(empresa_id));
create policy rubricas_folha_insert on rubricas_folha for insert to authenticated with check (eh_plataforma());
create policy rubricas_folha_update on rubricas_folha for update to authenticated using (eh_plataforma()) with check (eh_plataforma());
create policy rubricas_folha_delete on rubricas_folha for delete to authenticated using (false);
