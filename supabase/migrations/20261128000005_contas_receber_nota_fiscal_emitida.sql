-- Fase 2 (origens de criação do rascunho de NFS-e) -- botão "Gerar nota" em Contas a
-- Receber precisa saber se aquela conta já tem uma NFS-e (rascunho ou emitida) vinculada,
-- pra não deixar gerar duplicada e pra mostrar o selo na listagem.

alter table contas_receber
  add column nota_fiscal_emitida_id uuid references notas_fiscais_emitidas(id);
