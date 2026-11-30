-- Módulo novo (src/sped-contabil/) -- mesmo padrão de permissão de cada módulo anterior (ver
-- 20261116000003_esocial_lancamentos.sql).
insert into permissoes (recurso, acao) values
  ('sped_contabil', 'visualizar'), ('sped_contabil', 'editar')
on conflict (recurso, acao) do nothing;

insert into papel_permissoes (papel_id, permissao_id)
select p.id, perm.id
from papeis p
cross join permissoes perm
where p.nome in ('OPERADOR_CONTADOR', 'OPERADOR_EMPRESA')
  and perm.recurso = 'sped_contabil'
on conflict do nothing;
