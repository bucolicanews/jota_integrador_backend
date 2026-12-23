-- empresa_modulos_liberados() nunca incluía os módulos "núcleo" (lançamentos, contas a
-- pagar/receber, plano de contas, históricos, clientes, fornecedores) na lista fixa da
-- empresa interna_plataforma -- mesmo SUPER_ADMIN/ADMIN_FINANCEIRO/ADMIN_SUPORTE nunca
-- tiveram essas telas liberadas pra empresa própria da Jota (gap pré-existente, não
-- relacionado a papel/permissão). Reaplica a função inteira (create or replace) com a
-- lista completa.
create or replace function empresa_modulos_liberados(p_empresa_id uuid)
returns text[]
language sql stable security definer set search_path = public
as $$
  select case
    when (select tipo from empresas where id = p_empresa_id) = 'interna_plataforma'
      then array[
        'contratos', 'documentos_societarios', 'conciliacao_bancaria', 'protocolos', 'bancos', 'relatorios', 'sped',
        'fiscal', 'fiscal_basico', 'fiscal_pgmei', 'fiscal_pgdas', 'fiscal_caixa_postal', 'fiscal_completo',
        'lancamentos', 'contas_a_pagar', 'contas_a_receber', 'plano_contas', 'historicos', 'clientes', 'fornecedores'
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
