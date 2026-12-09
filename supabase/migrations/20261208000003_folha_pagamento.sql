-- 1 linha por funcionário × competência. Sem tabela filha de itens -- rubricas são um
-- conjunto fixo pequeno (~10), sempre as mesmas, nunca precisam ser filtradas/agregadas
-- item a item entre funcionários (diferente de notas_fiscais_itens, que existe porque
-- produto varia de verdade). Colunas tipadas pro que entra em lançamento contábil +
-- detalhes_calculo jsonb como snapshot de auditoria (faixas/parâmetros usados).

create table folha_pagamento (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id),
  funcionario_id uuid not null references funcionarios(id),
  competencia date not null, -- AAAA-MM-01, mesmo padrão de receitas_mensais
  salario_base numeric(12,2) not null,
  horas_extras_minutos int not null default 0,
  horas_extras_valor numeric(12,2) not null default 0,
  faltas_dias int not null default 0,
  faltas_valor numeric(12,2) not null default 0,
  proventos_total numeric(12,2) not null,
  inss_empregado_valor numeric(12,2) not null default 0,
  irrf_valor numeric(12,2) not null default 0,
  descontos_total numeric(12,2) not null,
  liquido numeric(12,2) not null,
  fgts_valor numeric(12,2) not null default 0,
  inss_patronal_valor numeric(12,2) not null default 0,
  rat_valor numeric(12,2) not null default 0,
  terceiros_valor numeric(12,2) not null default 0,
  status text not null default 'rascunho' check (status in ('rascunho', 'sem_lancamento', 'com_lancamento')),
  -- Snapshot do que foi usado no cálculo (ids/faixas das tabelas_tributarias vigentes,
  -- extra100Minutos/diasComFaltaInjustificada vindos do ponto, rat/fap/terceiros % usados)
  -- -- nunca recalculado retroativamente se a tabela tributária mudar depois.
  detalhes_calculo jsonb not null default '{}',
  conta_pagar_salario_id uuid references contas_pagar(id),
  conta_pagar_inss_id uuid references contas_pagar(id),
  conta_pagar_irrf_id uuid references contas_pagar(id),
  conta_pagar_fgts_id uuid references contas_pagar(id),
  conta_pagar_inss_patronal_id uuid references contas_pagar(id),
  criado_por uuid not null references usuarios(id),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (funcionario_id, competencia)
);

create trigger trg_folha_pagamento_atualizado_em before update on folha_pagamento
  for each row execute function set_atualizado_em();

create index idx_folha_pagamento_empresa_competencia on folha_pagamento(empresa_id, competencia);
create index idx_folha_pagamento_funcionario on folha_pagamento(funcionario_id);

comment on column folha_pagamento.status is 'rascunho = calculado, não fechado. sem_lancamento = fechamento tentado sem configuracoes_lancamentos_folha cadastrada (mesmo fluxo de importacoes_esocial). com_lancamento = títulos gerados.';
comment on column folha_pagamento.conta_pagar_salario_id is 'Idempotência -- nunca gera o título 2x ao reprocessar fechamento, mesmo padrão de das_mei.conta_pagar_provisao_id. Null = ainda não gerado (valor zero naquela competência, ou ainda sem config).';

alter table folha_pagamento enable row level security;

create policy folha_pagamento_select on folha_pagamento for select to authenticated using (pode_acessar_empresa(empresa_id));
create policy folha_pagamento_insert on folha_pagamento for insert to authenticated with check (eh_plataforma());
create policy folha_pagamento_update on folha_pagamento for update to authenticated using (eh_plataforma()) with check (eh_plataforma());
create policy folha_pagamento_delete on folha_pagamento for delete to authenticated using (false);
