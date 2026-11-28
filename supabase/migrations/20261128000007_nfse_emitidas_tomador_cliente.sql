-- Tomador vinculado a um cliente de verdade (cadastro de Clientes), não só texto livre --
-- snapshot do endereço na própria nota (não referência viva ao cliente): endereço do
-- cliente pode mudar depois, a nota tem que continuar refletindo o que valia na emissão.

alter table notas_fiscais_emitidas
  add column tomador_cliente_id uuid references clientes(id),
  add column tomador_email text,
  add column tomador_cep text,
  add column tomador_endereco text,
  add column tomador_numero text,
  add column tomador_complemento text,
  add column tomador_bairro text,
  add column tomador_cidade text,
  add column tomador_estado text;
