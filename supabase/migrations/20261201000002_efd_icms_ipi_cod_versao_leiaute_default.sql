-- COD_VER vigente em 2026 confirmado: leiaute 020 (NT 2025.001, Ato COTEPE/ICMS nº
-- 79/2025), em vigor desde 01/01/2026 -- fonte: NT oficial em sped.rfb.gov.br (nome do
-- arquivo "NT-2025.001 v1.0", leiaute 020) + confluência de fontes secundárias (TOTVS,
-- Tecnospeed, Conhecimento Fiscal). Leiaute 021 (NT 2026.001) só passa a valer em
-- janeiro/2027 -- revisar este default quando chegar essa data.
alter table configuracoes_efd_icms_ipi
  alter column cod_versao_leiaute set default '020';

comment on column configuracoes_efd_icms_ipi.cod_versao_leiaute is 'Registro 0000 campo COD_VER -- 020 vigente em 2026 (NT 2025.001/Ato COTEPE 79/2025); confirme na Tabela de Versão do Leiaute (Portal SPED) antes de transmitir, muda a partir de jan/2027 (leiaute 021, NT 2026.001).';
