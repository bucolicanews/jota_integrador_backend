-- Extensão ADITIVA de 20261116000001_tabelas_tributarias_folha.sql (nunca editar aquele
-- arquivo) -- INSS patronal é alíquota nacional fixa (20%), diferente de RAT/"terceiros"
-- que variam por empresa/CNAE/FAP e por isso NUNCA entram aqui, só em
-- configuracoes_folha_pagamento (per-empresa, contador informa).

alter table tabelas_tributarias drop constraint tabelas_tributarias_tipo_check;
alter table tabelas_tributarias add constraint tabelas_tributarias_tipo_check
  check (tipo in ('inss', 'irrf', 'fgts', 'inss_patronal'));

insert into tabelas_tributarias (tipo, vigencia_inicio, descricao, parametros) values
  ('inss_patronal', '2026-01-01', 'INSS patronal -- alíquota nacional fixa 20% sobre a folha, quando devida (gate de regime/anexo no módulo folha-pagamento -- Simples Nacional não-Anexo-IV é isento, substituído pelo DAS)', '{"aliquota_percentual": 20.00}'::jsonb);
