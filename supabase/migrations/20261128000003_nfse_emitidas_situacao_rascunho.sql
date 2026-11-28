-- Fase 1 (emissão em 2 passos) do módulo de NFS-e: `emitir` deixa de transmitir sozinho --
-- sempre cria um 'rascunho' primeiro; transmitir ao ADN é sempre uma ação manual separada
-- (TransmitirNfseUseCase), mesmo depois do credenciamento liberar. Precisa de 2 estados
-- novos ('rascunho' e 'conciliada_externamente', este último pra Fase 4/conciliação de XML
-- importado do Portal Nacional) -- troca o enum nativo por text+check (mesmo padrão já
-- usado em `protocolos`, migration 20260911000010) porque adicionar valor a enum nativo
-- (ALTER TYPE ... ADD VALUE) não pode rodar dentro de uma transação junto de outro DDL,
-- e esse módulo vai ganhar mais estados ainda na Fase 4.

alter table notas_fiscais_emitidas
  alter column situacao type text using situacao::text;

drop type situacao_nota_fiscal_emitida;

alter table notas_fiscais_emitidas
  add constraint notas_fiscais_emitidas_situacao_check
    check (situacao in ('rascunho', 'emitida', 'falha_transmissao', 'cancelada', 'substituida', 'conciliada_externamente'));
