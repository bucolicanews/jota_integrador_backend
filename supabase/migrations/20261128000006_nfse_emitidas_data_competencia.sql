-- Fase 3 (relatório de apoio ao preenchimento manual) -- filtro por competência exige a
-- coluna existir; a Fase 7 original não guardava `dataCompetencia` (só ia pro XML), mas o
-- relatório/impressão precisa dela pra orientar o preenchimento no Portal Nacional.

alter table notas_fiscais_emitidas
  add column data_competencia date not null default current_date;

alter table notas_fiscais_emitidas
  alter column data_competencia drop default;
