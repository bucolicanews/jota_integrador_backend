-- Fase 0 (correção contra XSD oficial) do módulo de EMISSÃO de NFS-e Nacional (ADN).
-- DPS/infDPS/prest/regTrib é OBRIGATÓRIO no leiaute real (tiposComplexos_v1.01.xsd/
-- TCRegTrib, confirmado lendo o XSD oficial baixado de gov.br/nfse em 2026-11-28) e hoje
-- não existe em `empresas` -- opSimpNac é derivado em código a partir de `regime_tributario`
-- (já existe), só os outros dois sub-campos do grupo precisam de coluna nova.

alter table empresas
  add column regime_especial_tributacao text not null default '0',
  add column regime_apuracao_simples_nacional text;

alter table empresas
  add constraint empresas_regime_especial_tributacao_check
    check (regime_especial_tributacao in ('0', '1', '2', '3', '4', '5', '6', '9'));

alter table empresas
  add constraint empresas_regime_apuracao_simples_nacional_check
    check (regime_apuracao_simples_nacional is null or regime_apuracao_simples_nacional in ('1', '2', '3'));
