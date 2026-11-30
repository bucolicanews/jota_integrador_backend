-- Histórico real de importação do S-1200 (eSocial) -- antes disso, nada era persistido (XML
-- só existia em memória durante o processamento), o que deixava reimportar a mesma
-- competência infinitas vezes, duplicando os títulos "Folha -- ..." gerados por
-- ImportarRemuneracaoEsocialUseCase (bug real, achado em sessão de testes 2026-11-17).
--
-- 1 competência = 1 importação (unique por empresa) -- trava "não pode importar competência
-- repetida" no nível do banco, não só na aplicação. Reimportar exige apagar a importação
-- anterior primeiro (ExcluirImportacaoEsocialUseCase).

create type status_importacao_esocial as enum ('sem_lancamento', 'com_lancamento');

create table importacoes_esocial (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id),
  competencia text not null,
  -- 'sem_lancamento' quando confirmada sem config de contas ainda (ver
  -- EfetuarLancamentoImportacaoEsocialUseCase) -- nunca bloqueia a importação em si por
  -- falta de config, só adia a geração do título contábil.
  status status_importacao_esocial not null default 'sem_lancamento',
  -- Totais cacheados na importação pra "Efetuar lançamento" não precisar reprocessar XML.
  bruto_salarios numeric(14,2) not null default 0,
  bruto_pro_labore numeric(14,2) not null default 0,
  total_inss numeric(14,2) not null default 0,
  total_fgts numeric(14,2) not null default 0,
  criado_por uuid not null references usuarios(id),
  criado_em timestamptz not null default now()
);

create unique index idx_importacoes_esocial_competencia on importacoes_esocial(empresa_id, competencia);

comment on table importacoes_esocial is 'Cabeçalho de 1 importação de folha (S-1200) por competência -- fonte de verdade pra aba "Arquivos importados" e pro bloqueio de reimportação.';

create table importacoes_esocial_arquivos (
  id uuid primary key default gen_random_uuid(),
  importacao_id uuid not null references importacoes_esocial(id) on delete cascade,
  empresa_id uuid not null references empresas(id), -- denormalizado, mesmo padrão de parcelas_contas_pagar (evita join só pra RLS/filtro)
  cpf_trab text not null,
  cod_categ text not null,
  classificacao text not null check (classificacao in ('funcionario', 'pro_labore')),
  bruto numeric(14,2) not null,
  inss numeric(14,2) not null
);

-- Trava "não pode importar arquivo repetido" -- mesmo trabalhador 2x na mesma competência
-- (dentro do mesmo lote de upload; entre lotes já é bloqueado pela unique de competência acima).
create unique index idx_importacoes_esocial_arquivos_cpf on importacoes_esocial_arquivos(importacao_id, cpf_trab);
create index idx_importacoes_esocial_arquivos_importacao on importacoes_esocial_arquivos(importacao_id);

comment on table importacoes_esocial_arquivos is 'Espelha, por trabalhador, o que veio em cada XML S-1200 -- nunca guarda o XML bruto (nunca foi requisito), só os campos já extraídos por parseXmlEvtRemun.';

alter table importacoes_esocial enable row level security;
alter table importacoes_esocial_arquivos enable row level security;

-- Mesmo padrão de configuracoes_lancamentos_notas_fiscais/agentes_notas_fiscais -- escrita só
-- pelo backend via client admin (service role), nunca direto do browser.
create policy importacoes_esocial_select on importacoes_esocial for select to authenticated using (pode_acessar_empresa(empresa_id));
create policy importacoes_esocial_insert on importacoes_esocial for insert to authenticated with check (eh_plataforma());
create policy importacoes_esocial_update on importacoes_esocial for update to authenticated using (eh_plataforma()) with check (eh_plataforma());
create policy importacoes_esocial_delete on importacoes_esocial for delete to authenticated using (false);

create policy importacoes_esocial_arquivos_select on importacoes_esocial_arquivos for select to authenticated using (pode_acessar_empresa(empresa_id));
create policy importacoes_esocial_arquivos_insert on importacoes_esocial_arquivos for insert to authenticated with check (eh_plataforma());
create policy importacoes_esocial_arquivos_delete on importacoes_esocial_arquivos for delete to authenticated using (false);
