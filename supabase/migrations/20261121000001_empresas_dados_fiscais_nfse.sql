-- Fase 1 do módulo de EMISSÃO de NFS-e Nacional (ADN). Dados fiscais que faltam pra montar
-- o DPS -- hoje `empresas` só tem o que o SERPRO/Integra Contador precisa, nada de município.
-- v1 só atende empresa em modo_acesso_serpro='certificado_proprio' (gate aplicado no usecase,
-- não aqui -- Modo A/procuração fica pra depois, não confirmado se a procuração Integra
-- Contador cobre o ADN).

alter table empresas
  add column inscricao_municipal text,
  add column codigo_municipio text, -- código IBGE do município (7 dígitos), usado em infNFSe/@Id e no DPS.
  add column cnae_principal text;

-- 1 empresa presta N serviços de código de tributação nacional diferente (cTribNac/LC116),
-- cada um com própria alíquota de ISS -- por isso tabela própria, não coluna em `empresas`.
create table empresa_servicos_fiscais (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id),
  codigo_tributacao_nacional text not null, -- DPS/infDPS/serv/cServ/cTribNac (LC116).
  descricao text not null,
  aliquota_iss numeric(5,2) not null,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  check (aliquota_iss >= 0 and aliquota_iss <= 100)
);

create unique index idx_empresa_servicos_fiscais_codigo on empresa_servicos_fiscais(empresa_id, codigo_tributacao_nacional);

alter table empresa_servicos_fiscais enable row level security;
create policy empresa_servicos_fiscais_select on empresa_servicos_fiscais for select to authenticated using (pode_acessar_empresa(empresa_id));
create policy empresa_servicos_fiscais_insert on empresa_servicos_fiscais for insert to authenticated with check (pode_acessar_empresa(empresa_id));
create policy empresa_servicos_fiscais_update on empresa_servicos_fiscais for update to authenticated using (pode_acessar_empresa(empresa_id)) with check (pode_acessar_empresa(empresa_id));
create policy empresa_servicos_fiscais_delete on empresa_servicos_fiscais for delete to authenticated using (false); -- nunca hard delete, usar ativo=false

-- Catálogo de ações é enum fixo do banco (permissoes_acao_check: visualizar/criar/editar/
-- excluir/bloquear, migration 20260906000002) -- sem "configurar"/"cancelar"/"consultar".
-- Leitura (listar/detalhe/danfse/consulta de preço) = visualizar; emitir = criar;
-- configurar série/serviço fiscal, cancelar, substituir = editar (mesmo padrão de
-- notas_servico: aprovar/rejeitar também caem em "editar", não ganham ação própria).
insert into permissoes (recurso, acao) values
  ('nfse_emissao', 'visualizar'),
  ('nfse_emissao', 'criar'),
  ('nfse_emissao', 'editar')
on conflict (recurso, acao) do nothing;

insert into papel_permissoes (papel_id, permissao_id)
select p.id, perm.id
from papeis p
cross join permissoes perm
where p.nome in ('OPERADOR_CONTADOR', 'OPERADOR_EMPRESA')
  and perm.recurso = 'nfse_emissao'
on conflict do nothing;
