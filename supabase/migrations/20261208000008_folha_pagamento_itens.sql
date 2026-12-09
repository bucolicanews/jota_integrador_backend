-- Itens avulsos lançados numa folha específica (funcionário x competência) -- snapshot do
-- nome/tipo da rubrica no momento do cálculo, não referência viva: a rubrica pode ser
-- renomeada/inativada depois sem afetar o histórico já calculado (mesmo princípio de
-- `folha_pagamento.detalhes_calculo` já guardar um snapshot das faixas/parâmetros usados).
-- unique(folha_pagamento_id, rubrica_id) -- no máximo 1 lançamento por rubrica por folha
-- (recalcular substitui, nunca duplica, mesma lógica de salvarRascunho do cabeçalho).

create table folha_pagamento_itens (
  id uuid primary key default gen_random_uuid(),
  folha_pagamento_id uuid not null references folha_pagamento(id) on delete cascade,
  rubrica_id uuid not null references rubricas_folha(id),
  nome_rubrica text not null,
  tipo text not null check (tipo in ('provento', 'desconto')),
  valor numeric(14,2) not null check (valor > 0),
  -- Preenchido ao fechar a folha, só se a rubrica tiver o par despesa/passivo configurado
  -- (mesma idempotência de folha_pagamento.conta_pagar_salario_id etc).
  conta_pagar_id uuid references contas_pagar(id),
  criado_em timestamptz not null default now(),
  unique (folha_pagamento_id, rubrica_id)
);

alter table folha_pagamento_itens enable row level security;

create policy folha_pagamento_itens_select on folha_pagamento_itens for select to authenticated using (
  exists (select 1 from folha_pagamento fp where fp.id = folha_pagamento_id and pode_acessar_empresa(fp.empresa_id))
);
create policy folha_pagamento_itens_insert on folha_pagamento_itens for insert to authenticated with check (eh_plataforma());
create policy folha_pagamento_itens_update on folha_pagamento_itens for update to authenticated using (eh_plataforma()) with check (eh_plataforma());
create policy folha_pagamento_itens_delete on folha_pagamento_itens for delete to authenticated using (eh_plataforma());
