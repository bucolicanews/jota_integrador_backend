-- Menu lateral precisa decidir item por item (CCMEI pro MEI, PGDAS-D pro Simples Nacional,
-- resto só no plano "completo"), mas "fiscal" continua sendo o pré-requisito real de
-- backend (@ExigirModulo('fiscal') em certificados/procuracoes/serpro.controller.ts --
-- certificado/procuração não dá pra fatiar, é condição de QUALQUER coisa fiscal). Por
-- isso isto é ADITIVO só -- nunca remove 'fiscal' de ninguém, só soma as 5 chaves novas
-- (fiscal_basico, fiscal_pgmei, fiscal_pgdas, fiscal_caixa_postal, fiscal_completo) em
-- quem já tinha 'fiscal' (preserva o acesso que já tinha). Ver MODULOS_LICENCIAVEIS em
-- plano.ts e MenuLateral.tsx no frontend pra qual item usa qual chave.

update contadores
set modulos_liberados = (
  select array_agg(distinct m)
  from unnest(
    modulos_liberados
    || array['fiscal_basico', 'fiscal_pgmei', 'fiscal_pgdas', 'fiscal_caixa_postal', 'fiscal_completo']
  ) as m
)
where 'fiscal' = any(modulos_liberados);

update planos
set modulos = (
  select array_agg(distinct m)
  from unnest(
    modulos
    || array['fiscal_basico', 'fiscal_pgmei', 'fiscal_pgdas', 'fiscal_caixa_postal', 'fiscal_completo']
  ) as m
)
where 'fiscal' = any(modulos);

alter table contadores
  alter column modulos_liberados set default array[
    'conciliacao_bancaria', 'bancos', 'protocolos', 'contratos', 'documentos_societarios', 'relatorios',
    'lancamentos', 'contas_a_pagar', 'contas_a_receber', 'plano_contas', 'clientes', 'fornecedores', 'historicos',
    'fiscal', 'fiscal_basico', 'fiscal_pgmei', 'fiscal_pgdas', 'fiscal_caixa_postal', 'fiscal_completo'
  ];

-- interna_plataforma (a própria Jota) sempre todos os módulos -- soma as 5 chaves novas,
-- mesma função de 20261201000003 (mantém 'fiscal').
create or replace function empresa_modulos_liberados(p_empresa_id uuid)
returns text[]
language sql stable security definer set search_path = public
as $$
  select case
    when (select tipo from empresas where id = p_empresa_id) = 'interna_plataforma'
      then array[
        'contratos', 'documentos_societarios', 'conciliacao_bancaria', 'protocolos', 'bancos', 'relatorios', 'sped',
        'fiscal', 'fiscal_basico', 'fiscal_pgmei', 'fiscal_pgdas', 'fiscal_caixa_postal', 'fiscal_completo'
      ]
    when (select tipo from empresas where id = p_empresa_id) = 'interna_contador'
      then coalesce(
        (select c.modulos_liberados from contadores c join empresas e on e.contador_id = c.id where e.id = p_empresa_id),
        array[]::text[]
      )
    else (
      coalesce(
        (
          select p.modulos
          from assinaturas a
          join planos p on p.id = a.plano_id
          where a.empresa_id = p_empresa_id and a.status = 'ativa'
          limit 1
        ),
        array[]::text[]
      )
      ||
      coalesce((select e.modulos_liberados from empresas e where e.id = p_empresa_id), array[]::text[])
    )
  end
$$;
