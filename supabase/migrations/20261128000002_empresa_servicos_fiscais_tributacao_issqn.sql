-- Fase 0 (correção contra XSD oficial) do módulo de EMISSÃO de NFS-e Nacional (ADN).
-- DPS/infDPS/valores/trib/tribMun/{tribISSQN,tpRetISSQN} são OBRIGATÓRIOS no leiaute real
-- (tiposComplexos_v1.01.xsd/TCTribMunicipal, confirmado lendo o XSD oficial em 2026-11-28) e
-- a versão anterior do código usava um grupo `issqn.{pAliq,vISS}` que não existe no XSD --
-- ficam aqui (catálogo por serviço, igual aliquota_iss), não em `empresas`.

alter table empresa_servicos_fiscais
  add column trib_issqn text not null default '1',
  add column tipo_imunidade_issqn text,
  add column tipo_retencao_issqn text not null default '1';

alter table empresa_servicos_fiscais
  add constraint empresa_servicos_fiscais_trib_issqn_check
    check (trib_issqn in ('1', '2', '3', '4'));

alter table empresa_servicos_fiscais
  add constraint empresa_servicos_fiscais_tipo_imunidade_issqn_check
    check (tipo_imunidade_issqn is null or tipo_imunidade_issqn in ('0', '1', '2', '3', '4', '5'));

alter table empresa_servicos_fiscais
  add constraint empresa_servicos_fiscais_tipo_retencao_issqn_check
    check (tipo_retencao_issqn in ('1', '2', '3'));
