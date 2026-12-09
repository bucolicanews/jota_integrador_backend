-- Config de negócio (RAT/FAP/terceiros/anexo -- tudo nullable de propósito, nunca um
-- default que inventa alíquota incerta) + config de contas pro lançamento automático
-- (mesmo molde de configuracoes_lancamentos_esocial, + par IRRF que faltava lá +
-- par INSS patronal, ambos nullable -- Simples Nacional não-Anexo-IV nunca configura).

create table configuracoes_folha_pagamento (
  empresa_id uuid primary key references empresas(id),
  rat_aliquota_percentual numeric(4,2) check (rat_aliquota_percentual in (1.00, 2.00, 3.00)),
  -- Ausência = multiplicador neutro 1.00 na hora de calcular (não é "inventar alíquota",
  -- é o ponto neutro definido pela própria regra RAT×FAP) -- tratado assim no código, não aqui.
  fap_ajuste numeric(4,2),
  -- Varia por FPAS/CNAE (Sistema S/INCRA/salário-educação) -- SEMPRE informado pelo
  -- contador, nunca tem default, cálculo bloqueia se precisar e estiver nulo.
  terceiros_percentual numeric(5,2),
  -- Não existe fonte persistida de Anexo em apuracao-simples (lá é calculado em runtime,
  -- nunca guardado) -- por isso esse campo manual aqui, só relevante p/ regime simples_nacional.
  anexo_simples_nacional text check (anexo_simples_nacional in ('I', 'II', 'III', 'IV', 'V')),
  -- extra100 do ponto eletrônico não distingue 50%/100% -- CLT usual é 50%, mas nunca assumir.
  percentual_hora_extra numeric(5,2),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid not null references usuarios(id)
);
alter table configuracoes_folha_pagamento enable row level security;
create policy configuracoes_folha_pagamento_deny on configuracoes_folha_pagamento for all using (false) with check (false);

create table configuracoes_lancamentos_folha (
  empresa_id uuid primary key references empresas(id),
  conta_despesa_salario_id uuid not null references plano_contas(id),
  conta_passivo_salario_a_pagar_id uuid not null references plano_contas(id),
  conta_despesa_inss_id uuid not null references plano_contas(id),
  conta_passivo_inss_id uuid not null references plano_contas(id),
  conta_despesa_irrf_id uuid references plano_contas(id),
  conta_passivo_irrf_id uuid references plano_contas(id),
  conta_despesa_fgts_id uuid references plano_contas(id),
  conta_passivo_fgts_id uuid references plano_contas(id),
  conta_despesa_inss_patronal_id uuid references plano_contas(id),
  conta_passivo_inss_patronal_id uuid references plano_contas(id),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid not null references usuarios(id)
);
alter table configuracoes_lancamentos_folha enable row level security;
create policy configuracoes_lancamentos_folha_deny on configuracoes_lancamentos_folha for all using (false) with check (false);

alter table lancamentos_contabeis drop constraint lancamentos_contabeis_origem_check;
alter table lancamentos_contabeis add constraint lancamentos_contabeis_origem_check
  check (origem in ('manual', 'contas_a_pagar', 'contas_a_receber', 'contrato', 'conciliacao_bancaria', 'das', 'notas_fiscais', 'esocial', 'estorno', 'folha'));
