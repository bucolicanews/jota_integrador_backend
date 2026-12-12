-- Cabeçalho/rodapé/marca d'água passam a ser propriedade do MODELO (persistido), não mais
-- algo escolhido na hora de imprimir -- cada modelo de contrato tem sua própria config.
-- Cabeçalho/rodapé têm 2 modos: 'estruturado' (razão social+CNPJ no cabeçalho, resolvidos
-- da empresa em tempo de impressão -- não duplicados aqui -- + título livre; endereço+
-- telefone livres no rodapé, sem fonte própria na tabela empresas ainda) ou 'texto_livre'
-- (substitui tudo por um texto só, digitado no modelo).

alter table modelos_contrato
  add column marca_dagua_ref text,
  add column cabecalho_modo text not null default 'estruturado' check (cabecalho_modo in ('estruturado', 'texto_livre')),
  add column cabecalho_titulo text,
  add column cabecalho_texto_livre text,
  add column rodape_modo text not null default 'estruturado' check (rodape_modo in ('estruturado', 'texto_livre')),
  add column rodape_endereco text,
  add column rodape_telefone text,
  add column rodape_texto_livre text;

comment on column modelos_contrato.marca_dagua_ref is 'Path no bucket privado marca-dagua-contratos -- leitura só via signed URL gerada pelo backend, nunca URL pública.';

insert into storage.buckets (id, name, public)
values ('marca-dagua-contratos', 'marca-dagua-contratos', false)
on conflict (id) do nothing;
