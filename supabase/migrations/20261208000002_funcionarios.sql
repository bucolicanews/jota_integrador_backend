-- Módulo de Folha de Pagamento (Fase 1 -- cálculo mensal INSS/IRRF/FGTS/patronal,
-- fechamento com lançamento automático; 13º/férias/rescisão/holerite/eSocial-geração ficam
-- fora desta fase, ver plano). `funcionarios` é um registro PRÓPRIO, independente de login
-- -- diferente de `ponto_configuracao_funcionario` (ponto_eletronico), que é um sidecar de
-- `usuarios` (exige conta na plataforma pra existir). Aqui o funcionário pode não ter
-- nenhum acesso ao sistema -- `usuario_id` fica nullable, só preenchido quando ele TAMBÉM
-- bate ponto eletrônico pela plataforma (nunca migramos/tocamos a FK existente do ponto).
--
-- empresa_id NOT NULL só (sem contador_id direto, diferente de ponto_registros -- aquilo é
-- padrão antigo herdado do jotaCaixa dual-tenant, já defasado). Staff do próprio escritório
-- do contador usa a empresa interna (tipo='interna_contador'), mesma convenção já usada em
-- notas_fiscais/contas_pagar/etc -- nunca um funcionário "solto" sem empresa nenhuma.

create table funcionarios (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id),
  usuario_id uuid unique references usuarios(id),
  nome text not null,
  cpf text not null,
  pis text unique,
  cargo text,
  -- Código da categoria do trabalhador no eSocial (ex: '101' CLT geral, '721' estatutário)
  -- -- catálogo completo fora de escopo validar agora, fica texto livre.
  categoria_esocial text,
  salario_base numeric(12,2) not null,
  -- Existe desde já pra não precisar de migration nova quando IRRF com dependente real
  -- entrar em escopo -- cálculo desta fase NUNCA lê essa coluna (sempre trata como 0).
  qtde_dependentes int not null default 0,
  data_admissao date not null,
  data_demissao date,
  ativo boolean not null default true,
  criado_por uuid not null references usuarios(id),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create trigger trg_funcionarios_atualizado_em before update on funcionarios
  for each row execute function set_atualizado_em();

create index idx_funcionarios_empresa on funcionarios(empresa_id);

comment on column funcionarios.usuario_id is 'Preenchido só quando o funcionário também bate ponto eletrônico pela plataforma -- liga ao mesmo usuario_id de ponto_registros/ponto_configuracao_funcionario, nunca migra aquela FK. Null = funcionário sem acesso ao sistema, horas extras/faltas ficam zeradas no cálculo da folha.';

alter table funcionarios enable row level security;

-- Dado de RH/salário -- funcionário nunca lê o próprio registro aqui (diferente de
-- ponto_registros, que é "bater o próprio ponto"). Backend usa service-role pra tudo --
-- RLS é defesa em profundidade, não o gate real. Mesmo padrão de notas_fiscais/folha_pagamento.

create policy funcionarios_select on funcionarios for select to authenticated using (pode_acessar_empresa(empresa_id));
create policy funcionarios_insert on funcionarios for insert to authenticated with check (eh_plataforma());
create policy funcionarios_update on funcionarios for update to authenticated using (eh_plataforma()) with check (eh_plataforma());
create policy funcionarios_delete on funcionarios for delete to authenticated using (false); -- nunca hard delete, usar ativo=false

insert into permissoes (recurso, acao) values
  ('folha_pagamento', 'visualizar'), ('folha_pagamento', 'criar'), ('folha_pagamento', 'editar'), ('folha_pagamento', 'excluir')
on conflict (recurso, acao) do nothing;

insert into papel_permissoes (papel_id, permissao_id)
select p.id, perm.id
from papeis p
cross join permissoes perm
where p.nome in ('OPERADOR_CONTADOR', 'OPERADOR_EMPRESA')
  and perm.recurso = 'folha_pagamento'
on conflict do nothing;
