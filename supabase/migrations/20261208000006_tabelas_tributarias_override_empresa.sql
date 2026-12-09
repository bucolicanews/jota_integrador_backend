-- Tabelas tributárias (INSS/IRRF/FGTS/INSS patronal) continuam GLOBAIS por padrão (empresa_id
-- null), mas uma empresa específica pode cadastrar a própria vigência quando tiver uma exceção
-- real (ex: FGTS reduzido de aprendiz/doméstico, convenção coletiva específica) -- nunca
-- duplicar a tabela nacional à toa, só usar quando precisar mesmo. Busca na hora de calcular
-- (TabelasTributariasRepositorioSupabase.obterVigente) tenta o override da empresa primeiro,
-- cai pra global se não achar.

alter table tabelas_tributarias add column empresa_id uuid references empresas(id);

alter table tabelas_tributarias drop constraint tabelas_tributarias_tipo_vigencia_inicio_key;

create unique index tabelas_tributarias_global_uniq on tabelas_tributarias (tipo, vigencia_inicio) where empresa_id is null;
create unique index tabelas_tributarias_empresa_uniq on tabelas_tributarias (tipo, vigencia_inicio, empresa_id) where empresa_id is not null;

-- Select já é `using (true)` (legislação pública, mantém). A policy de escrita super_admin
-- já existente (`tabelas_tributarias_escrita_super_admin`) continua valendo pra qualquer linha,
-- incluindo override -- esta é ADITIVA, mesmo padrão de `funcionarios_insert`/
-- `configuracoes_folha_pagamento` (RLS só libera `eh_plataforma()`, autorização real de
-- "é o contador dono dessa empresa" fica no controller via service-role, igual resto do
-- projeto).
create policy tabelas_tributarias_override_escrita on tabelas_tributarias for all
  using (empresa_id is not null and eh_plataforma())
  with check (empresa_id is not null and eh_plataforma());
