-- COD_VER (registro 0000 campo 02) muda conforme a Tabela de Versão do Leiaute vigente --
-- pesquisa não conseguiu confirmar com certeza o valor vigente em 2026 (fonte secundária
-- mencionou "006", não é fonte primária confiável o bastante pra cravar no código). Decisão:
-- nunca chutar esse número no gerador -- o contador confirma/atualiza aqui, consultando a
-- Tabela de Versão do Leiaute (Portal SPED) antes de transmitir.
alter table configuracoes_efd_contribuicoes
  add column cod_versao_leiaute text not null default '006';

comment on column configuracoes_efd_contribuicoes.cod_versao_leiaute is 'Registro 0000 campo COD_VER -- confirme o valor vigente na Tabela de Versão do Leiaute (Portal SPED) antes de transmitir, muda periodicamente.';
