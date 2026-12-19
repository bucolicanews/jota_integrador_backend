-- "Cliente paga depois" vira cobrança em 2 passos: contador gera a intenção (sem
-- escolher método), cliente escolhe PIX ou cartão na própria página dele depois. Até aqui
-- o método era travado em 'pix' na criação -- agora metodo fica null entre a intenção e a
-- escolha (nunca null depois que vira ordem PagBank de verdade).
alter table pagamentos_assinatura_creditos drop constraint if exists pagamentos_assinatura_creditos_metodo_check;
alter table pagamentos_assinatura_creditos alter column metodo drop not null;
alter table pagamentos_assinatura_creditos add constraint pagamentos_assinatura_creditos_metodo_check
  check (metodo is null or metodo in ('pix', 'cartao'));
