-- Recebimento à vista na emissão de NFS-e -- mesmo padrão de
-- configuracoes_lancamentos_notas_fiscais.conta_recebimento_vista_id: se preenchida, o
-- lançamento automático/manual pode lançar direto nessa conta (Débito Caixa/Banco, Crédito
-- Receita) em vez de criar Contas a Receber -- decisão por nota, feita pelo contador no
-- momento de gerar o lançamento (nunca inferida sozinha, NFS-e não carrega forma de
-- pagamento no XML como a NFCe carrega).

alter table configuracoes_lancamentos_nfse_emitida
  add column conta_caixa_id uuid references plano_contas(id);
