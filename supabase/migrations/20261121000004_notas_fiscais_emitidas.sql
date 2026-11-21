-- Fase 7 do módulo de emissão de NFS-e: persistência da saga (emitir-nfse.usecase.ts).
-- Transmissão à Sefin Nacional é SÍNCRONA (POST /nfse responde com a NFS-e definitiva ou a
-- lista de erros na mesma chamada, ver adn-transmissor.client.ts) -- por isso NÃO existe
-- consulta de situação assíncrona/polling aqui (desvio do levantamento inicial do plano,
-- que assumia processamento assíncrono antes da pesquisa contra fontes de integradores).
-- Espelha notas_servico (20261120000004) no que for NFS-e processada, mas é o lado EMISSÃO
-- (nasce de um DPS nosso, não de um XML de terceiro ingerido).

create type situacao_nota_fiscal_emitida as enum ('emitida', 'falha_transmissao', 'cancelada', 'substituida');

create table notas_fiscais_emitidas (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id),
  serie text not null,
  numero_dps integer not null,
  id_dps text not null,
  chave_acesso text,
  numero_nfse text,
  situacao situacao_nota_fiscal_emitida not null,
  xml_dps_assinado_ref text not null,
  xml_nfse_ref text,
  erros_transmissao jsonb,
  tomador_cnpj text,
  tomador_cpf text,
  tomador_nome text,
  codigo_tributacao_nacional text not null,
  valor_servico numeric(14,2) not null,
  valor_iss numeric(14,2) not null,
  nfse_substituta_id uuid references notas_fiscais_emitidas(id),
  criado_em timestamptz not null default now()
);

create unique index idx_nfse_emitidas_empresa_serie_numero on notas_fiscais_emitidas(empresa_id, serie, numero_dps);
create index idx_nfse_emitidas_empresa_situacao on notas_fiscais_emitidas(empresa_id, situacao);

comment on column notas_fiscais_emitidas.chave_acesso is 'Só populado quando situacao=emitida -- infNFSe/@Id da NFS-e definitiva (diferente de id_dps, que é a chave do DPS de envio).';
comment on column notas_fiscais_emitidas.erros_transmissao is 'Lista de {codigo,descricao,complemento} retornada pela Sefin Nacional quando situacao=falha_transmissao -- nunca sobrescrito, histórico da tentativa.';

alter table notas_fiscais_emitidas enable row level security;
create policy nfse_emitidas_select on notas_fiscais_emitidas for select to authenticated using (pode_acessar_empresa(empresa_id));
create policy nfse_emitidas_insert on notas_fiscais_emitidas for insert to authenticated with check (eh_plataforma());
create policy nfse_emitidas_update on notas_fiscais_emitidas for update to authenticated using (eh_plataforma()) with check (eh_plataforma());
create policy nfse_emitidas_delete on notas_fiscais_emitidas for delete to authenticated using (false);

insert into storage.buckets (id, name, public)
values ('nfse-emitidas-xml', 'nfse-emitidas-xml', false)
on conflict (id) do nothing;
